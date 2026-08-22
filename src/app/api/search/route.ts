import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { parse } from 'csv-parse/sync';

interface SongRow {
  title: string;
  field_artis: string;
  field_emotion: string;
  field_year: string;
  field_lyrics_lead: string;
  field_lyrics_chorus: string;
  field_lyrics_hook: string;
  field_name: string;
}

interface Song {
  id: number;
  title: string;
  artist: string;
  genre: string;
  year: string;
  lyrics: string;
}

let cachedSongs: Song[] | null = null;

function loadSongs(): Song[] {
  if (cachedSongs) return cachedSongs;

  const csvPath = path.join(process.cwd(), 'src', 'app', 'data', 'music_1500.csv');
  const fileContent = fs.readFileSync(csvPath, 'utf-8');

  const rows: SongRow[] = parse(fileContent, {
    columns: true,
    skip_empty_lines: true,
    relax_quotes: true,
    trim: true,
  });

  cachedSongs = rows.map((row, idx) => {
    const lyrics = [
      row.field_lyrics_lead ?? '',
      row.field_lyrics_chorus ?? '',
      row.field_lyrics_hook ?? '',
    ]
      .map((s) => s.replace(/\r/g, '').trim())
      .filter(Boolean)
      .join('\n\n');

    return {
      id: idx,
      title: row.title || row.field_name || 'ไม่ทราบชื่อเพลง',
      artist: row.field_artis || 'ไม่ทราบศิลปิน',
      genre: row.field_emotion || 'ลูกทุ่ง',
      year: row.field_year || '',
      lyrics,
    };
  });

  console.log(`[CSV] Loaded ${cachedSongs.length} songs into memory`);
  return cachedSongs;
}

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
    const body = await req.json() as { query?: string; limit?: number };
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
