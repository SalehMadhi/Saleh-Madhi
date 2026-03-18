import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { fetchStreams, fetchCategories, searchAllContent, onFailoverStatus } from '@/lib/xtream';
import { toast } from 'sonner';
import {
  getCachedContent,
  setCachedContent,
  clearContentCache,
  type ContentCacheData,
} from '@/lib/contentCache';

interface ContentSection {
  key: 'live' | 'vod' | 'series';
  title: string;
  count: string;
  icon: string;
}

const sections: ContentSection[] = [
  { key: 'live', title: 'القنوات المباشرة', count: '+14,903 قناة', icon: '📺' },
  { key: 'vod', title: 'أفلام', count: '+63,576 فيلم', icon: '🎬' },
  { key: 'series', title: 'مسلسلات', count: '+14,793 مسلسل', icon: '📀' },
];

// ── Image helpers ──

const optimizeImageUrl = (url: string): string => {
  if (!url) return url;
  return url.replace(/\/w600_and_h900_bestv2\//, '/w200/');
};

const buildImageProxyUrl = (url: string) => {
  if (!url) return '';
  const optimized = optimizeImageUrl(url);
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  if (supabaseUrl) {
    return `${supabaseUrl}/functions/v1/image-proxy?url=${encodeURIComponent(optimized)}`;
  }
  return optimized;
};

// ── Utility helpers ──

const shuffle = <T,>(arr: T[]): T[] => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// ── Pinned channel names (in display order) ──
const PINNED_CHANNELS = [
  'beIN SP⚽RTS 1 ᴿᴬᵂ',
  'MBC 1 ᴴᴰ',
  'THMANYAH 1 ᴴᴰ',
  'AL-KASS 7 ᴴᴰ',
];

/** Sort channels: pinned first in order, then random rest */
const sortChannels = (items: any[]): any[] => {
  const pinned: any[] = [];
  const rest: any[] = [];

  for (const name of PINNED_CHANNELS) {
    const found = items.find(
      (it) => it.name?.trim().toLowerCase() === name.toLowerCase()
    );
    if (found) pinned.push(found);
  }

  const pinnedIds = new Set(pinned.map((p) => p.stream_id || p.series_id));
  for (const it of items) {
    const id = it.stream_id || it.series_id;
    if (!pinnedIds.has(id)) rest.push(it);
  }

  return [...pinned, ...shuffle(rest)];
};

/** Sort movies/series by rating (descending) to show popular ones */
const sortByPopularity = (items: any[]): any[] => {
  return [...items].sort((a, b) => {
    const rA = parseFloat(a.rating || a.rating_5based || '0');
    const rB = parseFloat(b.rating || b.rating_5based || '0');
    return rB - rA;
  });
};

// ── Poster row (static, horizontally scrollable) ──

const PosterMarquee: React.FC<{ items: any[]; reverse?: boolean; sortFn?: (items: any[]) => any[] }> = ({ items, sortFn }) => {
  if (!items.length) return null;

  const sortedItems = sortFn ? sortFn(items) : shuffle(items);
  const visibleItems = sortedItems.slice(0, 60);

  return (
    <div className="overflow-x-auto pb-1" style={{ scrollbarWidth: 'none' }}>
      <div className="flex gap-3 w-max py-1">
        {visibleItems.map((item, i) => {
          const img = item.stream_icon || item.cover || '';
          return (
            <div
              key={`${item.stream_id || item.series_id || i}-${i}`}
              className="shrink-0 w-[110px] md:w-[140px] rounded-xl overflow-hidden bg-card border border-border/30 shadow-md"
            >
              {img ? (
                <img
                  src={buildImageProxyUrl(img)}
                  alt={item.name || ''}
                  width={140}
                  height={200}
                  className="w-full h-[155px] md:h-[200px] object-cover"
                  loading="lazy"
                  draggable={false}
                  onError={(e) => {
                    const target = e.target as HTMLImageElement;
                    target.onerror = null;
                    target.style.display = 'none';
                    const fallback = target.nextElementSibling as HTMLElement | null;
                    if (fallback) fallback.style.display = 'flex';
                  }}
                />
              ) : null}
              {/* Fallback placeholder */}
              <div
                className="w-full h-[155px] md:h-[200px] bg-muted items-center justify-center text-3xl"
                style={{ display: img ? 'none' : 'flex' }}
              >
                {item.name?.charAt(0) || '📺'}
              </div>
              <p className="font-body text-[10px] text-muted-foreground truncate px-2 py-1.5 text-center">{item.name}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ── Main component ──

const ContentShowcase: React.FC = () => {
  const navigate = useNavigate();
  const { credentials, isAuthenticated } = useAuth();

  const [data, setData] = useState<ContentCacheData>({ live: [], vod: [], series: [] });
  const [errors, setErrors] = useState<Record<string, string | null>>({ live: null, vod: null, series: null });
  const [isLoading, setIsLoading] = useState(true);

  // Search state
  const [searchQuery, setSearchQuery] = useState<Record<string, string>>({ live: '', vod: '', series: '' });
  const [searchOpen, setSearchOpen] = useState<Record<string, boolean>>({ live: false, vod: false, series: false });
  const [searchResults, setSearchResults] = useState<Record<string, any[]>>({ live: [], vod: [], series: [] });
  const [searching, setSearching] = useState<Record<string, boolean>>({ live: false, vod: false, series: false });
  const searchInputRefs = useRef<Record<string, HTMLInputElement | null>>({ live: null, vod: null, series: null });
  const debounceTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const loadStarted = useRef(false);

  // ─── Fetch data IMMEDIATELY on mount (no IntersectionObserver delay) ───
  useEffect(() => {
    if (!isAuthenticated || !credentials || loadStarted.current) return;
    loadStarted.current = true;

    // Check cache first — if found, render instantly with no API calls
    const cached = getCachedContent(credentials.host, credentials.username);
    if (cached) {
      console.log('[ContentShowcase] Serving from in-memory cache');
      setData(cached);
      setIsLoading(false);
      return;
    }

    // No cache — fetch from API immediately
    console.log('[ContentShowcase] No cache — fetching from API');
    loadData();
  }, [isAuthenticated, credentials]);

  /**
   * Fetch all three categories in parallel.
   * Strategy: for each type, fetch categories list, then pick a few and fetch their streams.
   * Each type is independent — a failure in one doesn't block the others.
   */
  const loadData = async () => {
    if (!credentials) return;
    setIsLoading(true);
    setErrors({ live: null, vod: null, series: null });

    const results: ContentCacheData = { live: [], vod: [], series: [] };
    const newErrors: Record<string, string | null> = { live: null, vod: null, series: null };
    let totalSuccess = 0;
    let totalFail = 0;

    // Fetch all three in parallel
    await Promise.all(
      sections.map(async (section) => {
        try {
          console.log(`[ContentShowcase] Fetching categories for: ${section.key}`);
          const cats = await fetchCategories(credentials, section.key);
          console.log(`[ContentShowcase] ${section.key} categories: ${cats.length}`);

          if (!cats.length) {
            newErrors[section.key] = 'لا توجد فئات متاحة';
            totalFail++;
            return;
          }

          const selectedCats = shuffle(cats).slice(0, section.key === 'live' ? 8 : 6);

          const streamGroups = await Promise.all(
            selectedCats.map((c: any) =>
              fetchStreams(credentials, section.key, c.category_id).catch(() => [])
            )
          );

          const allStreams: any[] = [];
          for (const group of streamGroups) {
            const arr = Array.isArray(group) ? group : [];
            const withImg = arr.filter((s: any) => s.stream_icon || s.cover);
            const picked = section.key === 'live'
              ? (withImg.length > 0 ? withImg : arr).slice(0, 15)
              : shuffle(withImg.length > 0 ? withImg : arr).slice(0, 12);
            allStreams.push(...picked);
          }

          results[section.key] = allStreams.slice(0, 60);
          totalSuccess++;
          console.log(`[ContentShowcase] ${section.key} items loaded: ${results[section.key].length}`);
        } catch (err) {
          console.error(`[ContentShowcase] Error fetching ${section.key}:`, err);
          results[section.key] = [];
          newErrors[section.key] = 'تعذر تحميل هذا القسم — حاول مرة أخرى';
          totalFail++;
        }
      })
    );

    setData(results);
    setErrors(newErrors);
    setIsLoading(false);

    // Show toast only for errors
    if (totalSuccess > 0 && totalFail > 0) {
      toast.warning(`تم تحميل ${totalSuccess} أقسام، وفشل ${totalFail}`, { duration: 4000 });
    } else if (totalFail > 0) {
      toast.error('تعذر الاتصال بالخادم — تحقق من اتصالك بالإنترنت', { duration: 5000 });
    }

    // Store in module-level cache
    setCachedContent(credentials.host, credentials.username, results);
  };

  // Manual refresh: clear cache and re-fetch
  const handleRefresh = () => {
    clearContentCache();
    loadStarted.current = false;
    loadData();
  };

  // ── Search logic ──

  const handleSearch = useCallback(async (type: 'live' | 'vod' | 'series', query: string) => {
    setSearchQuery(prev => ({ ...prev, [type]: query }));

    if (debounceTimers.current[type]) clearTimeout(debounceTimers.current[type]);

    if (!query.trim() || !credentials) {
      setSearchResults(prev => ({ ...prev, [type]: [] }));
      setSearching(prev => ({ ...prev, [type]: false }));
      return;
    }

    setSearching(prev => ({ ...prev, [type]: true }));

    debounceTimers.current[type] = setTimeout(async () => {
      try {
        const results = await searchAllContent(credentials, query);
        const found = results.find(r => r.type === type);
        setSearchResults(prev => ({ ...prev, [type]: found?.items || [] }));
      } catch {
        setSearchResults(prev => ({ ...prev, [type]: [] }));
      }
      setSearching(prev => ({ ...prev, [type]: false }));
    }, 400);
  }, [credentials]);

  const toggleSearch = (type: string) => {
    setSearchOpen(prev => {
      const newState = { ...prev, [type]: !prev[type] };
      if (newState[type]) {
        setTimeout(() => searchInputRefs.current[type]?.focus(), 100);
      } else {
        setSearchQuery(p => ({ ...p, [type]: '' }));
        setSearchResults(p => ({ ...p, [type]: [] }));
      }
      return newState;
    });
  };

  return (
    <section className="py-10">
      <div className="max-w-6xl mx-auto px-4">
        {/* Section title + Refresh button */}
        <div className="flex items-center justify-center gap-3 mb-2">
          <h2 className="font-display text-2xl md:text-3xl font-bold text-foreground text-center">استكشف المحتوى</h2>
          {isAuthenticated && (
            <button
              onClick={handleRefresh}
              disabled={isLoading}
              title="تحديث المحتوى"
              className="w-8 h-8 rounded-full bg-card border border-border/50 flex items-center justify-center text-muted-foreground hover:text-primary hover:border-primary/40 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className={isLoading ? 'animate-spin' : ''}
              >
                <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
                <path d="M21 3v5h-5" />
              </svg>
            </button>
          )}
        </div>
        <p className="font-body text-muted-foreground text-center mb-8">اسحب لاستعراض المحتوى أو استخدم البحث</p>

        <div className="space-y-8">
          {sections.map((section, idx) => (
            <div key={section.key} className="space-y-3">
              {/* Section Header */}
              <div className="flex items-center justify-between">
                <button
                  onClick={() => navigate(section.key === 'live' ? '/channels' : section.key === 'vod' ? '/movies' : '/series')}
                  className="flex items-center gap-2 group"
                >
                  <span className="text-xl">{section.icon}</span>
                  <h3 className="font-display text-lg font-bold text-foreground group-hover:text-primary transition-colors">{section.title}</h3>
                  <span className="font-body text-xs text-primary bg-primary/10 px-2 py-0.5 rounded-full">{section.count}</span>
                  <svg width="16" height="16" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" className="text-muted-foreground rotate-180 group-hover:text-primary group-hover:-translate-x-1 transition-all">
                    <path d="M7 4L12 9L7 14" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
                <button
                  onClick={() => toggleSearch(section.key)}
                  className="w-8 h-8 rounded-full bg-card border border-border/50 flex items-center justify-center text-muted-foreground hover:text-primary hover:border-primary/40 transition-colors"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" />
                  </svg>
                </button>
              </div>

              {/* Search Input */}
              {searchOpen[section.key] && (
                <div className="animate-fade-in">
                  <input
                    ref={el => { searchInputRefs.current[section.key] = el; }}
                    type="text"
                    placeholder={`ابحث في ${section.title}...`}
                    value={searchQuery[section.key]}
                    onChange={(e) => handleSearch(section.key, e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-card border border-border/50 font-body text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary/50 transition-colors"
                    dir="rtl"
                  />
                  {searchQuery[section.key] && (
                    <div className="mt-3">
                      {searching[section.key] ? (
                        <p className="font-body text-xs text-muted-foreground text-center py-4">جاري البحث...</p>
                      ) : searchResults[section.key].length > 0 ? (
                        <div className="flex gap-3 overflow-x-auto pb-2" style={{ scrollbarWidth: 'none' }}>
                          {searchResults[section.key].map((item, i) => {
                            const img = item.stream_icon || item.cover || '';
                            return (
                              <div key={i} className="shrink-0 w-[110px] rounded-xl overflow-hidden bg-card border border-border/30">
                                {img ? (
                                  <img
                                    src={buildImageProxyUrl(img)}
                                    alt={item.name}
                                    width={110}
                                    height={155}
                                    className="w-full h-[155px] object-cover"
                                    loading="lazy"
                                    onError={(e) => {
                                      const target = e.target as HTMLImageElement;
                                      target.onerror = null;
                                      target.style.display = 'none';
                                      const fallback = target.nextElementSibling as HTMLElement | null;
                                      if (fallback) fallback.style.display = 'flex';
                                    }}
                                  />
                                ) : null}
                                <div
                                  className="w-full h-[155px] bg-muted items-center justify-center text-2xl"
                                  style={{ display: img ? 'none' : 'flex' }}
                                >
                                  {item.name?.charAt(0) || '🎬'}
                                </div>
                                <p className="font-body text-[10px] text-muted-foreground truncate px-2 py-1.5 text-center">{item.name}</p>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="font-body text-xs text-muted-foreground text-center py-4">لا توجد نتائج</p>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Per-category error */}
              {errors[section.key] && !searchOpen[section.key] && (
                <p className="font-body text-xs text-destructive text-center py-2">
                  {errors[section.key]}
                </p>
              )}

              {/* Poster marquee */}
              {data[section.key]?.length > 0 && !searchOpen[section.key] && (
                <PosterMarquee
                  items={data[section.key]}
                  reverse={idx % 2 === 1}
                  sortFn={section.key === 'live' ? sortChannels : sortByPopularity}
                />
              )}

              {/* Loading skeleton */}
              {!data[section.key]?.length && !searchOpen[section.key] && !errors[section.key] && (
                <div className="flex gap-3 overflow-hidden">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div key={i} className="shrink-0 w-[110px] md:w-[140px] h-[190px] rounded-xl bg-card border border-border/30 animate-pulse" />
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default ContentShowcase;
