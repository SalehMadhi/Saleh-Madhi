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

const sections: ContentSection[] = [
  {
    key: 'live',
    title: 'القنوات المباشرة',
    count: '+14,600 قناة',
    icon: '📺',
    targetCategories: ['bein', 'mbc', 'thmanyah', 'ثمانية', 'kass', 'الكاس', 'ssc', 'shahid', 'شاهد', 'rotana', 'روتانا', 'abu dhabi', 'أبوظبي', 'dubai', 'دبي', 'sky', 'fox', 'national geographic', 'discovery', 'cartoon', 'cn', 'nick', 'spacetoon', 'art', 'lbc', 'mtv', 'الجزيرة', 'jazeera', 'alarabiya', 'العربية', 'sport', 'رياضة'],
  },
  {
    key: 'vod',
    title: 'أفلام',
    count: '+63,000 فيلم',
    icon: '🎬',
    targetCategories: ['action', 'comedy', 'drama', 'horror', 'arabic', 'عربي', 'thriller', 'sci-fi', 'animation', 'marvel', 'adventure', 'romantic', 'family', 'crime', 'documentary', 'war', 'fantasy', 'western', 'bollywood', 'turkish', 'تركي', 'korean', 'كوري'],
  },
  {
    key: 'series',
    title: 'مسلسلات',
    count: '+14,000 مسلسل',
    icon: '📀',
    targetCategories: ['arabic', 'عربي', 'turkish', 'تركي', 'korean', 'كوري', 'drama', 'action', 'comedy', 'thriller', 'netflix', 'anime', 'أنمي', 'documentary', 'crime', 'family', 'romantic', 'horror', 'sci-fi', 'historical', 'تاريخي'],
  },
];

const buildImageProxyUrl = (url: string) => {
  if (!url) return '';
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  if (supabaseUrl) {
    return `${supabaseUrl}/functions/v1/image-proxy?url=${encodeURIComponent(url)}`;
  }
  return url;
};

const shuffle = <T,>(arr: T[]): T[] => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/* ── Infinite Marquee with Drag Support ── */
const PosterMarquee: React.FC<{ items: any[]; reverse?: boolean }> = ({ items, reverse }) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const offsetRef = useRef(0);
  const animRef = useRef<number>();
  const isDragging = useRef(false);
  const dragStartX = useRef(0);
  const dragOffset = useRef(0);
  const pauseAuto = useRef(false);
  const pauseTimer = useRef<ReturnType<typeof setTimeout>>();
  const lastTime = useRef(0);
  const singleSetWidth = useRef(0);

  // Shuffle items initially and create 3 copies for seamless wrap
  const [shuffled] = useState(() => shuffle(items));
  const tripled = [...shuffled, ...shuffle(shuffled), ...shuffle(shuffled)];

  // Measure single set width
  useEffect(() => {
    if (!trackRef.current || !shuffled.length) return;
    const children = trackRef.current.children;
    const count = shuffled.length;
    let w = 0;
    for (let i = 0; i < count; i++) {
      w += (children[i] as HTMLElement).offsetWidth + 12;
    }
    singleSetWidth.current = w;
    // Start offset so we're in the middle set (allows drag in both directions)
    offsetRef.current = -w;
  }, [shuffled]);

  // Animation loop
  useEffect(() => {
    if (!shuffled.length) return;
    const speed = 0.6;

    const step = (time: number) => {
      if (lastTime.current === 0) lastTime.current = time;
      const dt = Math.min(time - lastTime.current, 50);
      lastTime.current = time;

      if (!pauseAuto.current && singleSetWidth.current > 0) {
        const dir = reverse ? 1 : -1;
        offsetRef.current += dir * speed * (dt / 16.67);
      }

      // Wrap: keep offset within the middle set range [-2*w, 0]
      if (singleSetWidth.current > 0) {
        const w = singleSetWidth.current;
        while (offsetRef.current <= -2 * w) offsetRef.current += w;
        while (offsetRef.current >= 0) offsetRef.current -= w;
      }

      if (trackRef.current) {
        trackRef.current.style.transform = `translateX(${offsetRef.current}px)`;
      }
      animRef.current = requestAnimationFrame(step);
    };

    animRef.current = requestAnimationFrame(step);
    return () => { if (animRef.current) cancelAnimationFrame(animRef.current); };
  }, [shuffled, reverse]);

  const handlePointerDown = (e: React.PointerEvent) => {
    isDragging.current = true;
    pauseAuto.current = true;
    if (pauseTimer.current) clearTimeout(pauseTimer.current);
    dragStartX.current = e.clientX;
    dragOffset.current = offsetRef.current;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging.current) return;
    const dx = e.clientX - dragStartX.current;
    offsetRef.current = dragOffset.current + dx;
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    isDragging.current = false;
    (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    pauseTimer.current = setTimeout(() => { pauseAuto.current = false; }, 3000);
  };

  if (!shuffled.length) return null;

  return (
    <div
      className="overflow-hidden cursor-grab active:cursor-grabbing select-none"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
    >
      <div ref={trackRef} className="flex gap-3 w-max py-1 will-change-transform">
        {tripled.map((item, i) => {
          const img = item.stream_icon || item.cover || '';
          return (
            <div
              key={`${item.stream_id || item.series_id || i}-${i}`}
              className="shrink-0 w-[110px] md:w-[140px] rounded-xl overflow-hidden bg-card border border-border/30 shadow-md hover:scale-105 transition-transform duration-300 pointer-events-none"
            >
              {img ? (
                <img
                  src={buildImageProxyUrl(img)}
                  alt={item.name || ''}
                  className="w-full h-[155px] md:h-[200px] object-cover"
                  loading="lazy"
                  draggable={false}
                  onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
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

  useEffect(() => {
    if (!isAuthenticated || !credentials) return;

    const load = async () => {
      const results: Record<string, any[]> = { live: [], vod: [], series: [] };

      await Promise.all(
        sections.map(async (section) => {
          try {
            const cats = await fetchCategories(credentials, section.key);
            if (!cats.length) return;

            // Match categories by target keywords
            const matched = cats.filter((c: any) => {
              const name = (c.category_name || '').toLowerCase();
              return section.targetCategories.some(keyword => name.includes(keyword.toLowerCase()));
            });

            // Use matched categories, fallback to random selection
            const toFetch = matched.length > 0 ? matched : cats;
            // Pick up to 8 diverse categories
            const shuffled = [...toFetch].sort(() => Math.random() - 0.5).slice(0, 8);

            const streams = await Promise.all(
              shuffled.map((c: any) => fetchStreams(credentials, section.key, c.category_id))
            );

            // Get diverse items: pick a few from each category
            const allStreams: any[] = [];
            for (const group of streams) {
              const arr = Array.isArray(group) ? group : [];
              // Pick up to 5 random from each category for diversity
              const picked = [...arr].sort(() => Math.random() - 0.5).slice(0, 5);
              allStreams.push(...picked);
            }

            // Shuffle final result and take up to 40
            results[section.key] = allStreams.sort(() => Math.random() - 0.5).slice(0, 40);
          } catch {
            results[section.key] = [];
          }
        })
      );
      setData(results);
    };
    load();
  }, [isAuthenticated, credentials]);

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
                                  <img src={buildImageProxyUrl(img)} alt={item.name} className="w-full h-[155px] object-cover" loading="lazy" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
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
