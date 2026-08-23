'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import Link from 'next/link';
import {
  Mic,
  Square,
  Search,
  Loader2,
  Music,
  Disc3,
  X,
  ShieldCheck,
  CheckCircle2,
  Copy,
  Check,
  Sparkles,
  Shuffle,
  ChevronLeft,
  ChevronRight,
  Heart,
} from 'lucide-react';
import { useFavorites, SearchResult } from '@/hooks/useFavorites';
import styles from './page.module.css';


declare global {
  interface Window {
    SpeechRecognition: new () => ISpeechRecognition;
    webkitSpeechRecognition: new () => ISpeechRecognition;
  }
}
interface SpeechRecognitionEvent extends Event {
  readonly results: SpeechRecognitionResultList;
}
interface SpeechRecognitionErrorEvent extends Event {
  readonly error: string;
}
interface ISpeechRecognition extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onstart: ((this: ISpeechRecognition, ev: Event) => void) | null;
  onend: ((this: ISpeechRecognition, ev: Event) => void) | null;
  onresult: ((this: ISpeechRecognition, ev: SpeechRecognitionEvent) => void) | null;
  onerror: ((this: ISpeechRecognition, ev: SpeechRecognitionErrorEvent) => void) | null;
}

const ICON_COLORS = [
  { bg: styles.iconBlue, text: '#4361ee' },
  { bg: styles.iconPink, text: '#e63946' },
  { bg: styles.iconGreen, text: '#2a9d8f' },
  { bg: styles.iconYellow, text: '#e76f51' },
  { bg: styles.iconPurple, text: '#7209b7' },
];

// Track whether user closed poster during SPA navigation session (resets on F5 refresh)
let hasClosedPosterInSession = false;

export default function Home() {
  const { isFavorite, toggleFavorite, favoritesCount } = useFavorites();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<{ msg: string; type: 'info' | 'error' } | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [showPoster, setShowPoster] = useState(!hasClosedPosterInSession);
  const [selectedSong, setSelectedSong] = useState<SearchResult | null>(null);
  const [copied, setCopied] = useState(false);

  const handleClosePoster = () => {
    hasClosedPosterInSession = true;
    setShowPoster(false);
  };

  // Recommended Songs State
  const [recommendedSongs, setRecommendedSongs] = useState<SearchResult[]>([]);
  const [loadingRecommend, setLoadingRecommend] = useState(false);

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalResults, setTotalResults] = useState(0);

  const resultsRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<ISpeechRecognition | null>(null);

  // ── Fetch Recommended Songs ──
  const fetchRecommendations = useCallback(async () => {
    setLoadingRecommend(true);
    try {
      const res = await fetch('/api/recommend');
      const data = await res.json();
      if (res.ok && data.results) {
        setRecommendedSongs(data.results);
      }
    } catch (err: unknown) {
      console.error('Failed to fetch recommendations:', err);
    } finally {
      setLoadingRecommend(false);
    }
  }, []);

  useEffect(() => {
    fetchRecommendations();
  }, [fetchRecommendations]);

  // ── Copy Lyrics Helper ──
  const handleCopyLyrics = (text: string) => {
    if (!navigator.clipboard) return;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // ── Clear Search ──
  const handleClearSearch = () => {
    setQuery('');
    setHasSearched(false);
    setResults([]);
    setStatus(null);
    setCurrentPage(1);
    setTotalPages(1);
    setTotalResults(0);
  };

  // ── Search ─────────────────────────────────────────────
  const doSearch = useCallback(async (q: string, targetPage = 1) => {
    if (!q.trim()) return;
    setLoading(true);
    setStatus(null);
    setResults([]);
    setHasSearched(true);
    setCurrentPage(targetPage);

    try {
      const res = await fetch('/api/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q, page: targetPage, limit: 10 }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Search failed');
      const list: SearchResult[] = data.results ?? [];
      setResults(list);
      setTotalResults(data.totalResults ?? 0);
      setTotalPages(data.totalPages ?? 1);

      if (list.length === 0) {
        setStatus({ msg: `ไม่พบเพลงที่ตรงกับ "${q}" ลองค้นหาด้วยคำอื่นดูนะครับ`, type: 'info' });
      }
    } catch (err: unknown) {
      setStatus({
        msg: err instanceof Error ? err.message : 'เกิดข้อผิดพลาด กรุณาลองใหม่',
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    doSearch(query, 1);
  };

  const handlePageChange = (newPage: number) => {
    if (newPage < 1 || newPage > totalPages) return;
    doSearch(query, newPage);
    if (resultsRef.current) {
      resultsRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // ── 🎤 Voice Search ────────────────────────────────────
  const toggleVoice = async () => {
    if (isRecording) {
      recognitionRef.current?.stop();
      setIsRecording(false);
      return;
    }

    const API = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!API) {
      setStatus({
        msg: 'เบราว์เซอร์นี้ยังไม่รองรับระบบสั่งการด้วยเสียง กรุณาใช้ Safari บน iOS หรือ Chrome บน Android ครับ',
        type: 'error',
      });
      return;
    }

    // 1. ขอสิทธิ์ไมโครโฟน
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((track) => track.stop());
      }
    } catch (err: unknown) {
      console.warn('Microphone permission request failed:', err);
      setStatus({
        msg: 'กรุณากด "อนุญาต" (Allow) ให้เข้าถึงไมโครโฟน เพื่อค้นหาด้วยเสียงพูดครับ',
        type: 'error',
      });
      return;
    }

    // 2. เริ่มต้น Speech Recognition
    try {
      const rec = new API();
      rec.lang = 'th-TH';
      rec.continuous = false;
      rec.interimResults = true;
      recognitionRef.current = rec;

      rec.onstart = () => {
        setIsRecording(true);
        setStatus({ msg: 'กำลังฟังเสียงพูด… พูดชื่อเพลงหรือศิลปินได้เลยครับ', type: 'info' });
      };

      rec.onresult = (e) => {
        let t = '';
        for (let i = 0; i < e.results.length; i++) {
          t += e.results[i][0].transcript;
        }
        setQuery(t);
      };

      rec.onend = () => {
        setIsRecording(false);
        setStatus(null);
        setQuery((q) => {
          if (q.trim()) setTimeout(() => doSearch(q), 0);
          return q;
        });
      };

      rec.onerror = (e) => {
        setIsRecording(false);
        const map: Record<string, string> = {
          'no-speech': 'ไม่ได้ยินเสียงพูด ลองกดไมค์แล้วพูดใหม่อีกครั้งนะครับ',
          'not-allowed': 'กรุณาอนุญาตให้ใช้งานไมโครโฟนในการตั้งค่าเบราว์เซอร์ครับ',
          'service-not-allowed': 'ระบบเสียงของเครื่องไม่อนุญาต กรุณาตรวจสอบการตั้งค่าไมค์',
          'audio-capture': 'ไม่พบไมโครโฟนที่พร้อมใช้งาน',
          'network': 'กรุณาตรวจสอบการเชื่อมต่ออินเทอร์เน็ตสำหรับระบบแปลงเสียง',
        };
        setStatus({ msg: map[e.error] ?? `ข้อผิดพลาด: ${e.error}`, type: 'error' });
      };

      rec.start();
    } catch (err: unknown) {
      console.error('Speech recognition error:', err);
      setIsRecording(false);
      setStatus({
        msg: 'ไม่สามารถเริ่มระบบฟังเสียงได้ กรุณาลองใหม่อีกครั้ง',
        type: 'error',
      });
    }
  };

  return (
    <div className={styles.app}>

      {/* ── WELCOME POSTER / NOTICE MODAL ── */}
      {showPoster && (
        <div className={styles.modalOverlay} onClick={handleClosePoster}>
          <div className={styles.posterCard} onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className={styles.closePosterBtn}
              onClick={handleClosePoster}
              aria-label="ปิดหน้าต่าง"
            >
              <X size={18} />
            </button>

            {/* Poster Header Icon */}
            <div className={styles.posterIconWrap}>
              <ShieldCheck size={36} className={styles.shieldIcon} />
            </div>

            <h2 className={styles.posterTitle}>คำแนะนำและข้อตกลงการใช้งาน</h2>
            <p className={styles.posterSubtitle}>
              สร้างโดย <strong>ทีมงาน GreenPoint</strong>
            </p>

            {/* Rules / Permissions Notice */}
            <div className={styles.rulesList}>
              <div className={styles.ruleItem}>
                <CheckCircle2 size={18} className={styles.ruleCheckIcon} />
                <div>
                  <strong>การขออนุญาตใช้ไมโครโฟน:</strong>
                  <p>เมื่อกดปุ่มไมค์ กรุณากด <u>&ldquo;อนุญาต&rdquo; (Allow)</u> เพื่อเปิดใช้งานระบบค้นหาด้วยเสียงพูด</p>
                </div>
              </div>

              <div className={styles.ruleItem}>
                <CheckCircle2 size={18} className={styles.ruleCheckIcon} />
                <div>
                  <strong>การรองรับอุปกรณ์:</strong>
                  <p>รองรับทั้ง iOS (Safari) และ Android (Chrome) ผ่านการเชื่อมต่อ HTTPS</p>
                </div>
              </div>

              <div className={styles.ruleItem}>
                <CheckCircle2 size={18} className={styles.ruleCheckIcon} />
                <div>
                  <strong>การค้นหาเพลง:</strong>
                  <p>สามารถพูดหรือพิมพ์ชื่อเพลง ศิลปิน หรือท่อนเนื้อเพลงภาษาไทยได้ทันที</p>
                </div>
              </div>
            </div>

            {/* Dismiss Button */}
            <button
              type="button"
              className={styles.startAppBtn}
              onClick={handleClosePoster}
            >
              รับทราบและเริ่มใช้งาน
            </button>
          </div>
        </div>
      )}

      {/* ── LYRICS MODAL / BOTTOM SHEET ── */}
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
                onClick={() => handleCopyLyrics(`${selectedSong.title} - ${selectedSong.artist}\n\n${selectedSong.lyrics}`)}
              >
                {copied ? <Check size={16} /> : <Copy size={16} />}
                <span>{copied ? 'คัดลอกเรียบร้อย' : 'คัดลอกเนื้อเพลง'}</span>
              </button>
              <button
                type="button"
                className={styles.closeBtn}
                onClick={() => setSelectedSong(null)}
              >
                ปิด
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
            <Link href="/" className={`${styles.navTab} ${styles.navTabActive}`}>
              <Music size={15} />
              <span>หน้าหลัก</span>
            </Link>
            <Link href="/favorites" className={styles.navTab}>
              <Heart size={15} fill="currentColor" color="#e63946" />
              <span>รายการโปรด</span>
              {favoritesCount > 0 && <span className={styles.favBadge}>{favoritesCount}</span>}
            </Link>
          </nav>
        </div>
        <p className={styles.appSub}>ค้นหาเพลงลูกทุ่ง 1,500 เพลง • สร้างโดย ทีมงาน GreenPoint</p>
      </div>

      {/* ── Sticky search bar ── */}
      <div className={styles.searchArea}>
        <form className={styles.searchBar} onSubmit={handleSubmit}>
          <input
            className={styles.searchInput}
            type="search"
            inputMode="search"
            enterKeyHint="search"
            placeholder="ชื่อเพลง ศิลปิน หรือเนื้อเพลง…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (!e.target.value.trim()) {
                setHasSearched(false);
                setResults([]);
              }
            }}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
          />
          {query && (
            <button
              type="button"
              className={styles.clearSearchBtn}
              onClick={handleClearSearch}
              aria-label="ล้างข้อความค้นหา"
            >
              <X size={16} />
            </button>
          )}
          <button
            type="submit"
            className={styles.searchSubmit}
            disabled={loading || !query.trim()}
            aria-label="ค้นหา"
          >
            {loading ? (
              <Loader2 className={styles.spinner} size={18} />
            ) : (
              <Search size={18} strokeWidth={2.4} />
            )}
          </button>
        </form>
      </div>

      {/* ── Status ── */}
      {status && (
        <div className={`${styles.statusMsg} ${styles[status.type]}`}>
          {status.msg}
        </div>
      )}

      {/* ── Recording indicator ── */}
      {isRecording && (
        <div className={styles.recordingHint}>
          <span className={styles.dot} />
          กำลังฟังเสียงพูด… แตะปุ่มไมค์ด้านล่างเพื่อหยุด
        </div>
      )}

      {/* ── Results & Recommended Songs ── */}
      <div className={styles.results} ref={resultsRef}>
        {/* Results count when user searched */}
        {!loading && hasSearched && results.length > 0 && (
          <div className={styles.resultsHeaderRow}>
            <p className={styles.resultsCount}>
              พบ {totalResults} เพลง (แสดงหน้า {currentPage} / {totalPages})
            </p>
            <button
              type="button"
              className={styles.resetSearchBtn}
              onClick={handleClearSearch}
            >
              ดูเพลงแนะนำ
            </button>
          </div>
        )}

        {/* Search Skeleton */}
        {loading && [0, 1, 2, 3, 4].map((i) => (
          <div key={i} className={styles.skeleton}>
            <div className={styles.skeletonIcon} />
            <div className={styles.skeletonLines}>
              <div className={styles.skeletonLine} />
              <div className={styles.skeletonLine} />
            </div>
          </div>
        ))}

        {/* Search Results Song Cards */}
        {!loading && hasSearched && results.map((song, idx) => {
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
                  {song.artist}{song.year ? ` · ${song.year}` : ''}
                </p>
                {song.lyricsSnippet && (
                  <p className={styles.cardLyrics}>{song.lyricsSnippet}</p>
                )}
              </div>
              {song.genre && <span className={styles.cardTag}>{song.genre}</span>}
              <button
                type="button"
                className={`${styles.favCardBtn} ${favorited ? styles.favCardBtnActive : ''}`}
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
        })}

        {/* Pagination Controls */}
        {!loading && hasSearched && totalPages > 1 && (
          <div className={styles.pagination}>
            <button
              type="button"
              className={styles.pageBtn}
              onClick={() => handlePageChange(currentPage - 1)}
              disabled={currentPage <= 1}
              aria-label="หน้าก่อนหน้า"
            >
              <ChevronLeft size={16} />
              <span>ก่อนหน้า</span>
            </button>
            <span className={styles.pageInfo}>
              หน้า {currentPage} / {totalPages}
            </span>
            <button
              type="button"
              className={styles.pageBtn}
              onClick={() => handlePageChange(currentPage + 1)}
              disabled={currentPage >= totalPages}
              aria-label="หน้าถัดไป"
            >
              <span>ถัดไป</span>
              <ChevronRight size={16} />
            </button>
          </div>
        )}

        {/* ── RECOMMENDED SONGS SECTION (Shown when not searching or empty search results) ── */}
        {!loading && (!hasSearched || results.length === 0) && (
          <div className={styles.recommendSection}>
            <div className={styles.recommendHeader}>
              <div className={styles.recommendTitleGroup}>
                <Sparkles className={styles.recommendIcon} size={20} />
                <h2 className={styles.recommendTitle}>เพลงแนะนำ 5 เพลง</h2>
              </div>
              <button
                type="button"
                className={styles.shuffleBtn}
                onClick={fetchRecommendations}
                disabled={loadingRecommend}
                aria-label="สุ่มเพลงใหม่"
              >
                <Shuffle size={15} className={loadingRecommend ? styles.spinner : ''} />
                <span>{loadingRecommend ? 'กำลังสุ่ม...' : 'สุ่มใหม่'}</span>
              </button>
            </div>

            {/* Recommended Song Cards */}
            <div className={styles.recommendList}>
              {loadingRecommend
                ? [0, 1, 2, 3, 4].map((i) => (
                    <div key={i} className={styles.skeleton}>
                      <div className={styles.skeletonIcon} />
                      <div className={styles.skeletonLines}>
                        <div className={styles.skeletonLine} />
                        <div className={styles.skeletonLine} />
                      </div>
                    </div>
                  ))
                : recommendedSongs.map((song, idx) => {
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
                            {song.artist}{song.year ? ` · ${song.year}` : ''}
                          </p>
                          {song.lyricsSnippet && (
                            <p className={styles.cardLyrics}>{song.lyricsSnippet}</p>
                          )}
                        </div>
                        {song.genre && <span className={styles.cardTag}>{song.genre}</span>}
                        <button
                          type="button"
                          className={`${styles.favCardBtn} ${favorited ? styles.favCardBtnActive : ''}`}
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
                  })}
            </div>
          </div>
        )}
      </div>

      {/* ── FAB Mic button (fixed bottom center) ── */}
      <div className={styles.fabWrap}>
        {isRecording && <span className={styles.ripple} />}
        {isRecording && <span className={styles.ripple2} />}
        <button
          type="button"
          className={`${styles.fab} ${isRecording ? styles.fabActive : ''}`}
          onClick={toggleVoice}
          aria-label={isRecording ? 'หยุดฟัง' : 'ค้นหาด้วยเสียง'}
        >
          {isRecording ? (
            <Square size={24} fill="currentColor" strokeWidth={0} />
          ) : (
            <Mic size={30} strokeWidth={2.3} />
          )}
        </button>
      </div>

    </div>
  );
}
