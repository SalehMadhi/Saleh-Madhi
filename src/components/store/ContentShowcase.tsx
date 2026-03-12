import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { fetchStreams, fetchCategories, searchAllContent } from '@/lib/xtream';

interface ContentSection {
  key: 'live' | 'vod' | 'series';
  title: string;
  count: string;
  icon: string;
  targetCategories: string[];
}

// Exact category names to match from the server
const LIVE_TARGET_CATEGORIES = [
  'AR| BEIN SPORTS ⁸ᴷ ʰᵉᵛᶜ⚽',
  'AR| MBC ⁴ᴷ',
  'AR| THMANYAH ⁸ᴷ ⚽',
  'AR| AL-KASS ◉⚽',
];

const sections: ContentSection[] = [
  {
    key: 'live',
    title: 'القنوات المباشرة',
    count: '+14,600 قناة',
    icon: '📺',
    targetCategories: LIVE_TARGET_CATEGORIES,
  },
  {
    key: 'vod',
    title: 'أفلام',
    count: '+63,000 فيلم',
    icon: '🎬',
    targetCategories: [],
  },
  {
    key: 'series',
    title: 'مسلسلات',
    count: '+14,000 مسلسل',
    icon: '📀',
    targetCategories: [],
  },
];

const optimizeImageUrl = (url: string): string => {
  if (!url) return url;
  // Downsize TMDB images from w600 to w200 for thumbnail display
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

const shuffle = <T,>(arr: T[]): T[] => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const normalizeCategoryName = (value: string = '') =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06ff]+/g, '');

const LIVE_CATEGORY_KEYWORDS = ['bein', 'sports', 'mbc', 'thmanyah', 'ثمانية', 'alkass', 'kass', 'الكاس'];

/* ── Static Row (animation paused temporarily for debugging) ── */
const PosterMarquee: React.FC<{ items: any[]; reverse?: boolean }> = ({ items }) => {
  if (!items.length) return null;

  const visibleItems = shuffle(items).slice(0, 60);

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
                    target.src = '/placeholder.svg';
                  }}
                />
              ) : (
                <div className="w-full h-[155px] md:h-[200px] bg-muted flex items-center justify-center text-3xl">
                  {item.name?.charAt(0) || '📺'}
                </div>
              )}
              <p className="font-body text-[10px] text-muted-foreground truncate px-2 py-1.5 text-center">{item.name}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const ContentShowcase: React.FC<{ onNavigate: (section: string) => void }> = ({ onNavigate }) => {
  const { credentials, isAuthenticated } = useAuth();
  const [data, setData] = useState<Record<string, any[]>>({ live: [], vod: [], series: [] });
  const [searchQuery, setSearchQuery] = useState<Record<string, string>>({ live: '', vod: '', series: '' });
  const [searchOpen, setSearchOpen] = useState<Record<string, boolean>>({ live: false, vod: false, series: false });
  const [searchResults, setSearchResults] = useState<Record<string, any[]>>({ live: [], vod: [], series: [] });
  const [searching, setSearching] = useState<Record<string, boolean>>({ live: false, vod: false, series: false });
  const searchInputRefs = useRef<Record<string, HTMLInputElement | null>>({ live: null, vod: null, series: null });
  const debounceTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const sectionRef = useRef<HTMLElement>(null);
  const dataLoadStarted = useRef(false);

  useEffect(() => {
    if (!isAuthenticated || !credentials || dataLoadStarted.current) return;

    // Defer loading until the section is near the viewport
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !dataLoadStarted.current) {
          dataLoadStarted.current = true;
          observer.disconnect();
          loadData();
        }
      },
      { rootMargin: '200px' }
    );

    if (sectionRef.current) {
      observer.observe(sectionRef.current);
    }

    return () => observer.disconnect();
  }, [isAuthenticated, credentials]);

  const loadData = async () => {
    if (!credentials) return;

    const results: Record<string, any[]> = { live: [], vod: [], series: [] };

    await Promise.all(
      sections.map(async (section) => {
        try {
          const cats = await fetchCategories(credentials, section.key);
          if (!cats.length) return;

          let selectedCats: any[];

          if (section.targetCategories.length > 0) {
            const normalizedTargets = section.targetCategories.map(normalizeCategoryName);
            selectedCats = cats.filter((c: any) => {
              const normalizedName = normalizeCategoryName(c.category_name || '');
              const exactMatch = normalizedTargets.includes(normalizedName);
              const keywordMatch = LIVE_CATEGORY_KEYWORDS.some(keyword =>
                normalizedName.includes(normalizeCategoryName(keyword))
              );
              return exactMatch || keywordMatch;
            });
          } else {
            // For vod/series: pick random categories
            selectedCats = [...cats].sort(() => Math.random() - 0.5).slice(0, 10);
          }

          if (!selectedCats.length) return;

          const streams = await Promise.all(
            selectedCats.map((c: any) => fetchStreams(credentials, section.key, c.category_id))
          );

          const allStreams: any[] = [];
          for (const group of streams) {
            const arr = Array.isArray(group) ? group : [];
            const picked = [...arr].sort(() => Math.random() - 0.5).slice(0, 8);
            allStreams.push(...picked);
          }

          results[section.key] = allStreams.sort(() => Math.random() - 0.5).slice(0, 50);
        } catch {
          results[section.key] = [];
        }
      })
    );
    setData(results);
  };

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
    <section ref={sectionRef} className="py-10">
      <div className="max-w-6xl mx-auto px-4">
        <h2 className="font-display text-2xl md:text-3xl font-bold text-foreground text-center mb-2">استكشف المحتوى</h2>
        <p className="font-body text-muted-foreground text-center mb-8">اسحب لاستعراض المحتوى أو استخدم البحث</p>

        <div className="space-y-8">
          {sections.map((section, idx) => (
            <div key={section.key} className="space-y-3">
              {/* Section Header */}
              <div className="flex items-center justify-between">
                <button
                  onClick={() => onNavigate(section.key)}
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
                                  <img src={buildImageProxyUrl(img)} alt={item.name} width={110} height={155} className="w-full h-[155px] object-cover" loading="lazy" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                                ) : (
                                  <div className="w-full h-[155px] bg-muted flex items-center justify-center text-2xl">{item.name?.charAt(0) || '🎬'}</div>
                                )}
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

              {/* Draggable Poster Marquee */}
              {data[section.key]?.length > 0 && !searchOpen[section.key] && (
                <PosterMarquee items={data[section.key]} reverse={idx % 2 === 1} />
              )}

              {/* Loading skeleton */}
              {!data[section.key]?.length && !searchOpen[section.key] && (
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
