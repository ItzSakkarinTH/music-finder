'use client';

import { useState, useEffect, useCallback } from 'react';

export interface SearchResult {
  songId: string;
  title: string;
  artist: string;
  genre: string;
  year: string;
  lyrics: string;
  lyricsSnippet: string;
}

const STORAGE_KEY = 'music_finder_favorites';
const EVENT_NAME = 'favorites-updated';

export function getStoredFavorites(): SearchResult[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (err) {
    console.error('Failed to parse favorites from localStorage:', err);
    return [];
  }
}

export function saveStoredFavorites(favs: SearchResult[]) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(favs));
    window.dispatchEvent(new Event(EVENT_NAME));
  } catch (err) {
    console.error('Failed to save favorites to localStorage:', err);
  }
}

export function useFavorites() {
  const [favorites, setFavorites] = useState<SearchResult[]>([]);

  useEffect(() => {
    setFavorites(getStoredFavorites());

    const handleUpdate = () => {
      setFavorites(getStoredFavorites());
    };

    window.addEventListener(EVENT_NAME, handleUpdate);
    window.addEventListener('storage', handleUpdate);

    return () => {
      window.removeEventListener(EVENT_NAME, handleUpdate);
      window.removeEventListener('storage', handleUpdate);
    };
  }, []);

  const isFavorite = useCallback(
    (songId: string) => {
      return favorites.some((item) => item.songId === songId);
    },
    [favorites]
  );

  const toggleFavorite = useCallback(
    (song: SearchResult) => {
      const current = getStoredFavorites();
      const exists = current.some((item) => item.songId === song.songId);
      let updated: SearchResult[];
      if (exists) {
        updated = current.filter((item) => item.songId !== song.songId);
      } else {
        updated = [song, ...current];
      }
      saveStoredFavorites(updated);
      setFavorites(updated);
    },
    []
  );

  return {
    favorites,
    isFavorite,
    toggleFavorite,
    favoritesCount: favorites.length,
  };
}
