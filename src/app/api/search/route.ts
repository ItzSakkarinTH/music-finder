import { NextResponse } from 'next/server';
import { loadSongs, Song } from '@/lib/songs';

function searchSongs(songs: Song[], query: string, limit = 10): Song[] {
  const q = query.toLowerCase().trim();
  return songs
    .filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.artist.toLowerCase().includes(q) ||
        s.lyrics.toLowerCase().includes(q) ||
        s.genre.toLowerCase().includes(q)
    )
    .slice(0, limit);
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { query?: string; limit?: number };
    const { query, limit = 10 } = body;

    if (!query || typeof query !== 'string' || !query.trim()) {
      return NextResponse.json({ error: 'Query is required' }, { status: 400 });
    }

    const songs = loadSongs();
    const matched = searchSongs(songs, query, limit);

    const results = matched.map((s) => ({
      songId: String(s.id),
      title: s.title,
      artist: s.artist,
      genre: s.genre,
      year: s.year,
      score: 1.0,
      lyrics: s.lyrics,
      lyricsSnippet:
        s.lyrics.slice(0, 120).replace(/\n/g, ' ') +
        (s.lyrics.length > 120 ? '…' : ''),
    }));

    return NextResponse.json({ query, results });
  } catch (err: unknown) {
    console.error('[Search API Error]', err);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
