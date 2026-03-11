import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { fetchStreams, fetchCategories } from '@/lib/xtream';
import { supabase } from '@/integrations/supabase/client';

interface ContentSection {
  key: 'live' | 'vod' | 'series';
  title: string;
  count: string;
  icon: string;
}

const sections: ContentSection[] = [
  { key: 'live', title: 'القنوات المباشرة', count: '+14,600 قناة', icon: '📺' },
  { key: 'vod', title: 'أفلام', count: '+63,000 فيلم', icon: '🎬' },
  { key: 'series', title: 'مسلسلات', count: '+14,000 مسلسل', icon: '📀' },
];

const buildImageProxyUrl = (url: string) => {
  if (!url) return '';
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  if (supabaseUrl) {
    return `${supabaseUrl}/functions/v1/image-proxy?url=${encodeURIComponent(url)}`;
  }
  return url;
};

const PosterMarquee: React.FC<{ items: any[]; reverse?: boolean }> = ({ items, reverse }) => {
  if (!items.length) return null;
  
  // Double items for seamless loop
  const doubled = [...items, ...items];
  
  return (
    <div className="overflow-hidden">
      <div
        className="flex gap-3 w-max"
        style={{
          animation: `${reverse ? 'marquee-reverse' : 'marquee-posters'} ${items.length * 3}s linear infinite`,
        }}
      >
        {doubled.map((item, i) => {
          const img = item.stream_icon || item.cover || '';
          return (
            <div
              key={`${item.stream_id || item.series_id || i}-${i}`}
              className="shrink-0 w-[120px] md:w-[140px] rounded-xl overflow-hidden bg-card border border-border/30 shadow-md hover:scale-105 transition-transform duration-300"
            >
              {img ? (
                <img
                  src={buildImageProxyUrl(img)}
                  alt={item.name || ''}
                  className="w-full h-[170px] md:h-[200px] object-cover"
                  loading="lazy"
                  onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                />
              ) : (
                <div className="w-full h-[170px] md:h-[200px] bg-muted flex items-center justify-center text-3xl">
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

  useEffect(() => {
    if (!isAuthenticated || !credentials) return;
    const load = async () => {
      const types: Array<'live' | 'vod' | 'series'> = ['live', 'vod', 'series'];
      const results: Record<string, any[]> = {};
      await Promise.all(
        types.map(async (type) => {
          try {
            const cats = await fetchCategories(credentials, type);
            if (cats.length > 0) {
              // Fetch from first 3 categories to get variety
              const streams = await Promise.all(
                cats.slice(0, 3).map((c: any) => fetchStreams(credentials, type, c.category_id))
              );
              results[type] = streams.flat().slice(0, 30);
            }
          } catch { results[type] = []; }
        })
      );
      setData(results);
    };
    load();
  }, [isAuthenticated, credentials]);

  const handleSearch = useCallback(async (type: 'live' | 'vod' | 'series', query: string) => {
    setSearchQuery(prev => ({ ...prev, [type]: query }));
    if (!query.trim() || !credentials) {
      setSearchResults(prev => ({ ...prev, [type]: [] }));
      return;
    }
    setSearching(prev => ({ ...prev, [type]: true }));
    try {
      const actionMap = { live: 'get_live_streams', vod: 'get_vod_streams', series: 'get_series' };
      const baseUrl = credentials.host.replace(/\/+$/, '');
      const params = new URLSearchParams({ username: credentials.username, password: credentials.password, action: actionMap[type] });
      const url = `${baseUrl}/player_api.php?${params.toString()}`;
      
      // Use existing smartFetch via fetchStreams with empty category to get all, then filter client-side
      // For simplicity, search through already loaded data + fetch all if needed
      const { searchAllContent } = await import('@/lib/xtream');
      const results = await searchAllContent(credentials, query);
      const found = results.find(r => r.type === type);
      setSearchResults(prev => ({ ...prev, [type]: found?.items || [] }));
    } catch {
      setSearchResults(prev => ({ ...prev, [type]: [] }));
    }
    setSearching(prev => ({ ...prev, [type]: false }));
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
        <p className="font-body text-muted-foreground text-center mb-8">اضغط على أي قسم لتصفح المحتوى المتاح</p>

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
                  {/* Search Results */}
                  {searchQuery[section.key] && (
                    <div className="mt-3">
                      {searching[section.key] ? (
                        <p className="font-body text-xs text-muted-foreground text-center py-4">جاري البحث...</p>
                      ) : searchResults[section.key].length > 0 ? (
                        <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-thin">
                          {searchResults[section.key].map((item, i) => {
                            const img = item.stream_icon || item.cover || '';
                            return (
                              <div key={i} className="shrink-0 w-[120px] rounded-xl overflow-hidden bg-card border border-border/30">
                                {img ? (
                                  <img src={buildImageProxyUrl(img)} alt={item.name} className="w-full h-[170px] object-cover" loading="lazy" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                                ) : (
                                  <div className="w-full h-[170px] bg-muted flex items-center justify-center text-2xl">{item.name?.charAt(0) || '🎬'}</div>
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

              {/* Poster Marquee */}
              {data[section.key]?.length > 0 && !searchOpen[section.key] && (
                <PosterMarquee items={data[section.key]} reverse={idx % 2 === 1} />
              )}

              {/* Loading skeleton */}
              {!data[section.key]?.length && !searchOpen[section.key] && (
                <div className="flex gap-3 overflow-hidden">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div key={i} className="shrink-0 w-[120px] md:w-[140px] h-[200px] rounded-xl bg-card border border-border/30 animate-pulse" />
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
