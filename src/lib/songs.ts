import fs from 'fs';
import path from 'path';
import { parse } from 'csv-parse/sync';

export interface SongRow {
  title: string;
  field_artis: string;
  field_emotion: string;
  field_year: string;
  field_lyrics_lead: string;
  field_lyrics_chorus: string;
  field_lyrics_hook: string;
  field_name: string;
}

export interface Song {
  id: number;
  title: string;
  artist: string;
  genre: string;
  year: string;
  lyrics: string;
}

let cachedSongs: Song[] | null = null;

export function loadSongs(): Song[] {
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
