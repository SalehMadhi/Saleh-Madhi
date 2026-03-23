import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import useEmblaCarousel from 'embla-carousel-react';

interface ContentItem {
  id: string;
  section: 'live' | 'vod';
  name: string;
  logo_url: string;
  sort_order: number;
}

interface ContentSection {
  key: 'live' | 'vod';
  title: string;
  icon: string;
  link: string;
}

const sections: ContentSection[] = [
  { key: 'live', title: 'القنوات المباشرة', icon: '📺', link: '/channels' },
  { key: 'vod', title: 'الأفلام والمسلسلات', icon: '🎬', link: '/channels' },
];

const InfiniteRow: React.FC<{ items: ContentItem[]; link: string }> = ({ items, link }) => {
  const navigate = useNavigate();
  // Triple items for seamless loop illusion
  const loopItems = [...items, ...items, ...items];

  const [emblaRef, emblaApi] = useEmblaCarousel({
    loop: true,
    align: 'start',
    direction: 'rtl',
    dragFree: true,
    containScroll: false,
  });

  // Auto-scroll
  useEffect(() => {
    if (!emblaApi) return;
    const interval = setInterval(() => {
      emblaApi.scrollNext();
    }, 3000);
    return () => clearInterval(interval);
  }, [emblaApi]);

  return (
    <div className="relative">
      {/* Fade hint on the left edge (start in RTL) */}
      <div className="pointer-events-none absolute left-0 top-0 bottom-0 w-10 z-10 bg-gradient-to-r from-background to-transparent" />
      <div ref={emblaRef} className="overflow-hidden">
        <div className="flex gap-3 py-1">
          {loopItems.map((item, idx) => (
            <button
              key={`${item.id}-${idx}`}
              onClick={() => navigate(link)}
              className="shrink-0 w-[100px] md:w-[140px] rounded-xl overflow-hidden bg-card border border-border/30 shadow-md hover:border-primary/40 transition-colors text-left"
            >
              {item.logo_url ? (
                <img
                  src={item.logo_url}
                  alt={item.name}
                  width={140}
                  height={200}
                  className="w-full h-[140px] md:h-[200px] object-cover"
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
              <div
                className="w-full h-[140px] md:h-[200px] bg-muted items-center justify-center text-3xl"
                style={{ display: item.logo_url ? 'none' : 'flex' }}
              >
                {item.name?.charAt(0) || '📺'}
              </div>
              <p className="font-body text-[10px] text-muted-foreground truncate px-2 py-1.5 text-center">{item.name}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

const ContentShowcase: React.FC = () => {
  const navigate = useNavigate();
  const [items, setItems] = useState<ContentItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchItems = async () => {
      const { data } = await supabase
        .from('homepage_content')
        .select('*')
        .order('sort_order', { ascending: true });
      setItems((data as any[]) || []);
      setLoading(false);
    };
    fetchItems();
  }, []);

  return (
    <section className="py-10">
      <div className="max-w-6xl mx-auto px-4">
        <div className="flex items-center justify-center gap-3 mb-2">
          <h2 className="font-display text-2xl md:text-3xl font-bold text-foreground text-center">استكشف المحتوى</h2>
        </div>
        <p className="font-body text-muted-foreground text-center mb-8">اسحب لاستعراض المحتوى ←</p>

        <div className="space-y-8">
          {sections.map((section) => {
            const sectionItems = items.filter(i => i.section === section.key);

            return (
              <div key={section.key} className="space-y-3">
                <div className="flex items-center justify-between">
                  <button
                    onClick={() => navigate(section.link)}
                    className="flex items-center gap-2 group"
                  >
                    <span className="text-xl">{section.icon}</span>
                    <h3 className="font-display text-lg font-bold text-foreground group-hover:text-primary transition-colors">{section.title}</h3>
                    <svg width="16" height="16" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" className="text-muted-foreground rotate-180 group-hover:text-primary group-hover:-translate-x-1 transition-all">
                      <path d="M7 4L12 9L7 14" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                </div>

                {sectionItems.length > 0 ? (
                  <InfiniteRow items={sectionItems} link={section.link} />
                ) : loading ? (
                  <div className="flex gap-3 overflow-hidden">
                    {Array.from({ length: 6 }).map((_, i) => (
                      <div key={i} className="shrink-0 w-[100px] md:w-[140px] h-[175px] rounded-xl bg-card border border-border/30 animate-pulse" />
                    ))}
                  </div>
                ) : (
                  <p className="font-body text-xs text-muted-foreground text-center py-4">لا توجد عناصر — أضفها من لوحة التحكم</p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default ContentShowcase;
