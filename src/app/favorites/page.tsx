'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Heart,
  Music,
  Disc3,
  X,
  Copy,
  Check,
  Search,
} from 'lucide-react';
import { useFavorites, SearchResult } from '@/hooks/useFavorites';
import styles from '../page.module.css';

const ICON_COLORS = [
  { bg: styles.iconBlue, text: '#4361ee' },
  { bg: styles.iconPink, text: '#e63946' },
  { bg: styles.iconGreen, text: '#2a9d8f' },
  { bg: styles.iconYellow, text: '#e76f51' },
  { bg: styles.iconPurple, text: '#7209b7' },
];

export default function FavoritesPage() {
  const { favorites, isFavorite, toggleFavorite, favoritesCount } = useFavorites();
  const [selectedSong, setSelectedSong] = useState<SearchResult | null>(null);
  const [copied, setCopied] = useState(false);
  const [filterQuery, setFilterQuery] = useState('');

  const handleCopyLyrics = (text: string) => {
    if (!navigator.clipboard) return;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const filteredFavorites = favorites.filter((song) => {
    if (!filterQuery.trim()) return true;
    const q = filterQuery.toLowerCase();
    return (
      song.title.toLowerCase().includes(q) ||
      song.artist.toLowerCase().includes(q) ||
      song.genre.toLowerCase().includes(q) ||
      song.lyrics.toLowerCase().includes(q)
    );
  });

  return (
    <div className={styles.app}>
      {/* ── LYRICS MODAL ── */}
      {selectedSong && (
        <div className={styles.modalOverlay} onClick={() => setSelectedSong(null)}>
          <div className={styles.lyricsModalCard} onClick={(e) => e.stopPropagation()}>
            <div className={styles.lyricsHeader}>
              <div className={styles.lyricsHeaderInfo}>
                <h3 className={styles.lyricsSongTitle}>{selectedSong.title}</h3>
                <p className={styles.lyricsSongArtist}>
                  🎤 {selectedSong.artist}
                  {selectedSong.year ? ` • ปี ${selectedSong.year}` : ''}
                </p>
                {selectedSong.genre && (
                  <span className={styles.lyricsGenreTag}>{selectedSong.genre}</span>
                )}
              </div>
              <button
                type="button"
                className={styles.closeLyricsBtn}
                onClick={() => setSelectedSong(null)}
                aria-label="ปิดเนื้อเพลง"
              >
                <X size={20} />
              </button>
            </div>

            {/* Lyrics Content */}
            <div className={styles.lyricsContent}>
              {selectedSong.lyrics ? (
                selectedSong.lyrics.split('\n\n').map((verse, vIdx) => (
                  <p key={vIdx} className={styles.lyricsVerse}>
                    {verse}
                  </p>
                ))
              ) : (
                <p className={styles.noLyrics}>ไม่มีข้อมูลเนื้อเพลงสำหรับเพลงนี้</p>
              )}
            </div>

            {/* Modal Bottom Actions */}
            <div className={styles.lyricsActions}>
              <button
                type="button"
                className={`${styles.favModalBtn} ${
                  isFavorite(selectedSong.songId) ? styles.favModalBtnActive : ''
                }`}
                onClick={() => toggleFavorite(selectedSong)}
              >
                <Heart
                  size={16}
                  fill={isFavorite(selectedSong.songId) ? 'currentColor' : 'none'}
                />
                <span>
                  {isFavorite(selectedSong.songId) ? 'อยู่ในรายการโปรด' : 'เพิ่มในรายการโปรด'}
                </span>
              </button>

              <button
                type="button"
                className={styles.copyBtn}
                onClick={() =>
                  handleCopyLyrics(
                    `${selectedSong.title} - ${selectedSong.artist}\n\n${selectedSong.lyrics}`
                  )
                }
              >
                {copied ? <Check size={16} /> : <Copy size={16} />}
                <span>{copied ? 'คัดลอกเรียบร้อย' : 'คัดลอกเนื้อเพลง'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Header with Navigation Tabs ── */}
      <div className={styles.header}>
        <div className={styles.headerTop}>
          <div className={styles.headerTitleRow}>
            <Disc3 className={styles.headerIcon} size={26} strokeWidth={2.4} />
            <h1 className={styles.appName}>Song Finder</h1>
          </div>

          <nav className={styles.navTabs}>
            <Link href="/" className={styles.navTab}>
              <Music size={15} />
              <span>หน้าหลัก</span>
            </Link>
            <Link href="/favorites" className={`${styles.navTab} ${styles.navTabActive}`}>
              <Heart size={15} fill="currentColor" color="#e63946" />
              <span>รายการโปรด</span>
              {favoritesCount > 0 && <span className={styles.favBadge}>{favoritesCount}</span>}
            </Link>
          </nav>
        </div>
        <p className={styles.appSub}>เพลงโปรดของคุณ • บันทึกไว้ฟังภายหลัง</p>
      </div>

      {/* ── Search/Filter in Favorites (If favorites exist) ── */}
      {favorites.length > 0 && (
        <div className={styles.searchArea}>
          <div className={styles.searchBar}>
            <input
              className={styles.searchInput}
              type="text"
              placeholder="ค้นหาในเพลงโปรดของคุณ…"
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
            />
            {filterQuery && (
              <button
                type="button"
                className={styles.clearSearchBtn}
                onClick={() => setFilterQuery('')}
                aria-label="ล้างการค้นหา"
              >
                <X size={16} />
              </button>
            )}
            <div className={styles.searchSubmit} style={{ background: '#e63946' }}>
              <Search size={18} strokeWidth={2.4} />
            </div>
          </div>
        </div>
      )}

      {/* ── Favorites Content Area ── */}
      <div className={styles.results}>
        <div className={styles.favPageHeader}>
          <div className={styles.favPageTitleGroup}>
            <Heart className={styles.favPageIcon} size={22} fill="currentColor" />
            <h2 className={styles.favPageTitle}>รายการโปรด</h2>
          </div>
          <span className={styles.favPageCount}>ทั้งหมด {favorites.length} เพลง</span>
        </div>

        {/* ── Empty State ── */}
        {favorites.length === 0 ? (
          <div className={styles.empty}>
            <div className={styles.emptyIconWrap}>
              <Heart size={36} color="#e63946" />
            </div>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '6px' }}>
              ยังไม่มีเพลงโปรด
            </h3>
            <p className={styles.emptyText}>
              กดรูปหัวใจ ❤️ ที่เพลงที่คุณชอบในการค้นหาหรือเพลงแนะนำ
              <br />
              เพื่อบันทึกเพลงโปรดไว้ดูย้อนหลังได้ทุกเมื่อ
            </p>
            <Link
              href="/"
              className={styles.startAppBtn}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                marginTop: '20px',
                maxWidth: '220px',
                textDecoration: 'none',
              }}
            >
              <Music size={18} />
              <span>ค้นหาเพลงเลย</span>
            </Link>
          </div>
        ) : filteredFavorites.length === 0 ? (
          /* ── Filter Empty State ── */
          <div className={styles.empty}>
            <p className={styles.emptyText}>ไม่พบเพลงโปรดที่ตรงกับ &ldquo;{filterQuery}&rdquo;</p>
          </div>
        ) : (
          /* ── Song Cards List ── */
          filteredFavorites.map((song, idx) => {
            const colorTheme = ICON_COLORS[idx % ICON_COLORS.length];
            const favorited = isFavorite(song.songId);

            return (
              <div
                key={song.songId || idx}
                className={styles.card}
                onClick={() => setSelectedSong(song)}
                role="button"
                tabIndex={0}
              >
                <div className={`${styles.cardIcon} ${colorTheme.bg}`}>
                  <Music size={22} color={colorTheme.text} strokeWidth={2.2} />
                </div>

                <div className={styles.cardBody}>
                  <p className={styles.cardTitle}>{song.title}</p>
                  <p className={styles.cardArtist}>
                    {song.artist}
                    {song.year ? ` · ${song.year}` : ''}
                  </p>
                  {song.lyricsSnippet && (
                    <p className={styles.cardLyrics}>{song.lyricsSnippet}</p>
                  )}
                </div>

                {song.genre && <span className={styles.cardTag}>{song.genre}</span>}

                {/* Heart Button */}
                <button
                  type="button"
                  className={`${styles.favCardBtn} ${
                    favorited ? styles.favCardBtnActive : ''
                  }`}
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleFavorite(song);
                  }}
                  aria-label={favorited ? 'เอาออกจากรายการโปรด' : 'เพิ่มในรายการโปรด'}
                >
                  <Heart size={18} fill={favorited ? 'currentColor' : 'none'} />
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
