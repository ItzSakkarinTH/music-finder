import { NextResponse } from 'next/server';
import { loadSongs } from '@/lib/songs';

export async function GET() {
  try {
    const songs = loadSongs();
    if (!songs || songs.length === 0) {
      return NextResponse.json({ results: [] });
    }

    const count = Math.min(5, songs.length);
    const selectedIndices = new Set<number>();
    
    while (selectedIndices.size < count) {
      const randomIndex = Math.floor(Math.random() * songs.length);
      selectedIndices.add(randomIndex);
    }

    const selectedSongs = Array.from(selectedIndices).map((idx) => songs[idx]);

    const results = selectedSongs.map((s) => ({
      songId: String(s.id),
      title: s.title,
      artist: s.artist,
      genre: s.genre,
      year: s.year,
      lyrics: s.lyrics,
      lyricsSnippet:
        s.lyrics.slice(0, 120).replace(/\n/g, ' ') +
        (s.lyrics.length > 120 ? '…' : ''),
    }));

    return NextResponse.json({ results });
  } catch (err: unknown) {
    console.error('[Recommend API Error]', err);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
