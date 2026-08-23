import { NextResponse } from 'next/server';
import { loadSongs, Song } from '@/lib/songs';

function normalizeText(text: string): string {
  if (!text) return '';
  return text.trim().toLowerCase().normalize('NFC').replace(/\s+/g, ' ');
}

function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[] = Array.from({ length: n + 1 }, (_, i) => i);

  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      if (a[i - 1] === b[j - 1]) {
        dp[j] = prev;
      } else {
        dp[j] = 1 + Math.min(prev, dp[j], dp[j - 1]);
      }
      prev = temp;
    }
  }

  return dp[n];
}

function getMinSimilarity(queryLen: number): number {
  if (queryLen <= 3) return 0.8;
  if (queryLen <= 6) return 0.6;
  return 0.5;
}

function getFuzzyScore(
  qNorm: string,
  targetNorm: string,
  maxFuzzyScore: number,
  minSim: number
): number {
  if (!qNorm || !targetNorm) return 0;
  const dist = levenshteinDistance(qNorm, targetNorm);
  const maxLen = Math.max(qNorm.length, targetNorm.length);
  if (maxLen === 0) return 0;
  const similarity = Math.max(0, 1 - dist / maxLen);
  if (similarity < minSim) return 0;
  return similarity * maxFuzzyScore;
}

function getLyricsFuzzyScore(
  qNorm: string,
  lyricsNorm: string,
  maxFuzzyScore: number,
  minSim: number
): number {
  if (!qNorm || !lyricsNorm) return 0;
  const qLen = qNorm.length;
  if (qLen === 0) return 0;

  // Cap lyrics length to avoid excessive computation
  const maxLyricsLen = 500;
  const lyrics = lyricsNorm.length > maxLyricsLen ? lyricsNorm.slice(0, maxLyricsLen) : lyricsNorm;

  const windowSizes = [qLen - 1, qLen, qLen + 1].filter((w) => w > 0);
  let minDist = Infinity;

  // Calculate max allowed distance for early exit
  const maxAllowedDist = Math.floor(qLen * (1 - minSim));

  for (const wSize of windowSizes) {
    if (wSize > lyrics.length) {
      const dist = levenshteinDistance(qNorm, lyrics);
      if (dist < minDist) minDist = dist;
      continue;
    }

    // Step > 1 to reduce computation: step=1 for short queries, larger for long
    const step = qLen <= 4 ? 1 : Math.max(1, Math.floor(qLen / 3));

    for (let i = 0; i <= lyrics.length - wSize; i += step) {
      const windowStr = lyrics.slice(i, i + wSize);
      const dist = levenshteinDistance(qNorm, windowStr);
      if (dist < minDist) {
        minDist = dist;
      }
      if (minDist <= maxAllowedDist) break;
    }
    if (minDist <= maxAllowedDist) break;
  }

  if (minDist === Infinity) return 0;
  const similarity = Math.max(0, 1 - minDist / qLen);
  if (similarity < minSim) return 0;
  return similarity * maxFuzzyScore;
}

interface ScoredSong {
  song: Song;
  score: number;
}

function searchSongs(songs: Song[], query: string): ScoredSong[] {
  const qNorm = normalizeText(query);
  if (!qNorm || qNorm.length < 2) {
    return [];
  }

  const minSim = getMinSimilarity(qNorm.length);
  const scoredList: ScoredSong[] = [];

  for (const s of songs) {
    const titleNorm = normalizeText(s.title);
    const artistNorm = normalizeText(s.artist);
    const genreNorm = normalizeText(s.genre);

    // Title
    const titleExact = titleNorm.includes(qNorm) ? 100 : 0;
    const titleFuzzy = getFuzzyScore(qNorm, titleNorm, 80, minSim);
    const titleScore = Math.max(titleExact, titleFuzzy);

    // Artist
    const artistExact = artistNorm.includes(qNorm) ? 80 : 0;
    const artistFuzzy = getFuzzyScore(qNorm, artistNorm, 60, minSim);
    const artistScore = Math.max(artistExact, artistFuzzy);

    // Genre
    const genreExact = genreNorm.includes(qNorm) ? 60 : 0;
    const genreFuzzy = getFuzzyScore(qNorm, genreNorm, 40, minSim);
    const genreScore = Math.max(genreExact, genreFuzzy);

    // Current best from title/artist/genre
    let bestScore = Math.max(titleScore, artistScore, genreScore);

    // Lyrics — exact check first (cheap), fuzzy only if it could improve bestScore
    const lyricsNorm = normalizeText(s.lyrics);
    const lyricsExact = lyricsNorm.includes(qNorm) ? 50 : 0;
    let lyricsScore = lyricsExact;

    // Only run expensive lyrics fuzzy if:
    // 1. No exact lyrics match (exact=50 already beats fuzzy max=35)
    // 2. bestScore < 35 (lyrics fuzzy max is 35, can't improve if bestScore >= 35)
    if (lyricsExact === 0 && bestScore < 35) {
      const lyricsFuzzy = getLyricsFuzzyScore(qNorm, lyricsNorm, 35, minSim);
      lyricsScore = lyricsFuzzy;
    }

    const finalScore = Math.max(bestScore, lyricsScore);

    if (finalScore > 0) {
      scoredList.push({ song: s, score: finalScore });
    }
  }

  scoredList.sort((a, b) => b.score - a.score);
  return scoredList;
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { query?: string; page?: number; limit?: number };
    const { query } = body;

    const rawPage = Number(body.page);
    const rawLimit = Number(body.limit);

    const page = !isNaN(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
    const limit = !isNaN(rawLimit) && rawLimit >= 1 ? Math.min(Math.floor(rawLimit), 50) : 10;

    if (!query || typeof query !== 'string' || !query.trim() || query.trim().length < 2) {
      return NextResponse.json(
        { error: 'คำค้นหาต้องมีความยาวอย่างน้อย 2 ตัวอักษร' },
        { status: 400 }
      );
    }

    const songs = loadSongs();
    const scoredSongs = searchSongs(songs, query);

    const totalResults = scoredSongs.length;
    const totalPages = Math.ceil(totalResults / limit) || 1;

    const startIndex = (page - 1) * limit;
    const paginated = scoredSongs.slice(startIndex, startIndex + limit);

    const results = paginated.map(({ song: s, score }) => ({
      songId: String(s.id),
      title: s.title,
      artist: s.artist,
      genre: s.genre,
      year: s.year,
      score: Number(score.toFixed(2)),
      lyrics: s.lyrics,
      lyricsSnippet:
        s.lyrics.slice(0, 120).replace(/\n/g, ' ') +
        (s.lyrics.length > 120 ? '…' : ''),
    }));

    return NextResponse.json({
      query,
      results,
      totalResults,
      page,
      totalPages,
    });
  } catch (err: unknown) {
    console.error('[Search API Error]', err);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

