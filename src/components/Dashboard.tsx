import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { fetchCategories, fetchStreams, fetchAllStreams, fetchSeriesInfo, buildStreamUrl, searchAllContent, onFailoverStatus } from '@/lib/xtream';
import VideoPlayer from './VideoPlayer';
import { useDebounce } from '@/hooks/useDebounce';
import { buildSmartIndex, smartSearch, type SmartSearchEntry } from '@/lib/smartSearch';
import { showBottomToast } from '@/components/ui/BottomToast';

type TabType = 'live' | 'vod' | 'series';

interface Category {
  category_id: string;
  category_name: string;
  parent_id: number;
}

interface StreamItem {
  stream_id?: number;
  series_id?: number;
  name: string;
  stream_icon?: string;
  cover?: string;
  container_extension?: string;
}

/* ── Smart search index type (imported from smartSearch.ts) ── */

const FALLBACK_IMG = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="200" height="280" fill="%231A1D23"><rect width="200" height="280"/><text x="100" y="140" text-anchor="middle" fill="%23888B94" font-size="14" font-family="sans-serif">لا صورة</text></svg>';

const TAB_CONFIG: { key: TabType; label: string; icon: React.ReactNode }[] = [
  {
    key: 'live',
    label: 'القنوات المباشرة',
    icon: (
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5">
        <rect x="2" y="3" width="14" height="10" rx="2" />
        <path d="M6 16H12" strokeLinecap="round" />
        <path d="M9 13V16" />
      </svg>
    ),
  },
  {
    key: 'vod',
    label: 'الأفلام',
    icon: (
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5">
        <rect x="2" y="2" width="14" height="14" rx="2" />
        <path d="M7 6L12 9L7 12V6Z" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
  {
    key: 'series',
    label: '🍿 المسلسلات',
    icon: (
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5">
        <rect x="1" y="4" width="11" height="10" rx="1.5" />
        <rect x="4" y="2" width="11" height="10" rx="1.5" />
        <path d="M9 6L13 8.5L9 11V6Z" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
];

const ALL_PAGE_TARGET = 180;
const ALL_CATEGORY_BATCH = 8;

/* ── BUG FIX 3: Page size for "load more" pagination ── */
const PAGE_SIZE = 40;

/* ── Build smart search index once for instant fuzzy filtering ── */
/* (Logic moved to src/lib/smartSearch.ts) */

const Dashboard: React.FC<{ initialTab?: 'live' | 'vod' | 'series' }> = ({ initialTab }) => {
  const navigate = useNavigate();
  const { credentials, logout, ensureCredentials } = useAuth();

  // Trigger lazy auto-login on mount
  useEffect(() => { ensureCredentials(); }, []);
  const [activeTab, setActiveTab] = useState<TabType>(initialTab || 'live');
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [isAllSelected, setIsAllSelected] = useState(false);
  const [allStreamsCounts, setAllStreamsCounts] = useState<Record<TabType, number>>({ live: 0, vod: 0, series: 0 });
  const [streams, setStreams] = useState<StreamItem[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [loadingStreams, setLoadingStreams] = useState(false);
  const [playerUrl, setPlayerUrl] = useState<string | null>(null);
  const [playerTitle, setPlayerTitle] = useState('');
  const [playerStreamType, setPlayerStreamType] = useState<'live' | 'vod' | 'series'>('live');
  const [seriesInfo, setSeriesInfo] = useState<any>(null);
  const [selectedSeries, setSelectedSeries] = useState<StreamItem | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [expandedTab, setExpandedTab] = useState<TabType | null>(initialTab || 'live');
  const [trialPromptItem, setTrialPromptItem] = useState<string | null>(null);

  // Sync tab when navigating from store
  useEffect(() => {
    if (initialTab && initialTab !== activeTab) {
      setActiveTab(initialTab);
      setExpandedTab(initialTab);
      setSelectedCategory(null);
      setStreams([]);
    }
  }, [initialTab]);
  
  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<{ type: 'live' | 'vod' | 'series'; items: any[] }[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const searchTimeout = useRef<ReturnType<typeof setTimeout>>();
  const [categoryFilter, setCategoryFilter] = useState('');
  const [inCategorySearch, setInCategorySearch] = useState('');
  const [allModeLoadingMore, setAllModeLoadingMore] = useState(false);
  const [allModeHasMore, setAllModeHasMore] = useState(false);
  const [allHasMoreByTab, setAllHasMoreByTab] = useState<Record<TabType, boolean>>({ live: false, vod: false, series: false });

  /* ── SERVER-SIDE SEARCH: mode, results, loading, cache ── */
  const [searchMode, setSearchMode] = useState<'browse' | 'search'>('browse');
  const [serverSearchResults, setServerSearchResults] = useState<StreamItem[]>([]);
  const [serverSearchLoading, setServerSearchLoading] = useState(false);
  /* Cache full content lists per type so server is called only once per type per session */
  const fullContentCacheRef = useRef<Record<TabType, StreamItem[] | null>>({ live: null, vod: null, series: null });

  /* ── BUG FIX 2: Store total counts in a ref so they never change after first load ── */
  const totalCountsRef = useRef<Record<TabType, number>>({ live: 0, vod: 0, series: 0 });

  /* ── BUG FIX 3: "Load more" pagination state — replaces virtual scroll ── */
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const categoriesByTabRef = useRef<Record<TabType, Category[]>>({ live: [], vod: [], series: [] });
  const allModeStateRef = useRef<Record<TabType, { items: StreamItem[]; nextCategoryIndex: number; hasMore: boolean }>>({
    live: { items: [], nextCategoryIndex: 0, hasMore: false },
    vod: { items: [], nextCategoryIndex: 0, hasMore: false },
    series: { items: [], nextCategoryIndex: 0, hasMore: false },
  });
  const allModeInFlightRef = useRef<Record<TabType, boolean>>({ live: false, vod: false, series: false });
  const activeTabRef = useRef<TabType>(activeTab);

  /* ── Smart search index — built once per data load, stored in ref ── */
  const searchIndexRef = useRef<SmartSearchEntry[]>([]);

  // Rebuild smart search index whenever streams array changes
  useEffect(() => {
    searchIndexRef.current = buildSmartIndex(streams);
  }, [streams]);

  // Initial data loading progress — default to false if no credentials
  const [initialLoading, setInitialLoading] = useState(!!credentials);
  const [loadProgress, setLoadProgress] = useState(0);
  const [loadMessage, setLoadMessage] = useState('جاري الاتصال بالخادم...');
  const initialLoadDone = useRef(false);

  // Failover status — disabled to avoid spammy toasts
  useEffect(() => {
    onFailoverStatus(null);
    return () => { onFailoverStatus(null); };
  }, []);

  // Initial load: fetch all 3 category types to verify connectivity + show progress
  useEffect(() => {
    if (!credentials || initialLoadDone.current) return;
    initialLoadDone.current = true;
    setInitialLoading(true);

    const loadAll = async () => {
      setInitialLoading(true);
      setLoadProgress(5);
      setLoadMessage('جاري الاتصال بالخادم...');

      const steps: { type: 'live' | 'vod' | 'series'; label: string; progress: number }[] = [
        { type: 'live', label: 'جاري جلب القنوات المباشرة...', progress: 30 },
        { type: 'vod', label: 'جاري جلب الأفلام...', progress: 60 },
        { type: 'series', label: 'جاري جلب المسلسلات...', progress: 85 },
      ];

      let liveCategories: Category[] = [];
      let hasAnyData = false;
      let hasError = false;

      for (const step of steps) {
        setLoadMessage(step.label);
        setLoadProgress(step.progress);
        try {
          const cats = await fetchCategories(credentials, step.type);
          categoriesByTabRef.current[step.type] = cats;
          if (cats.length > 0) hasAnyData = true;
          if (step.type === 'live') liveCategories = cats;
          if (step.type === activeTab) setCategories(cats);
        } catch (err) {
          hasError = true;
          console.error(`[Dashboard] Error fetching ${step.type}:`, err);
        }
      }

      setLoadProgress(100);
      if (hasAnyData) {
        setLoadMessage('تم جلب البيانات بنجاح!');
        showBottomToast('تم جلب المحتوى بنجاح ✓', { duration: 3000 });
      } else if (hasError) {
        setLoadMessage('تعذر الاتصال بالخادم — حاول مرة أخرى');
        showBottomToast('تعذر الاتصال بالخادم — تحقق من اتصالك بالإنترنت', { duration: 5000 });
      } else {
        setLoadMessage('لا توجد بيانات متاحة حالياً');
      }

      if (activeTab === 'live' && liveCategories.length > 0) {
        setCategories(liveCategories);
      }

      setTimeout(() => {
        setInitialLoading(false);
      }, hasAnyData ? 800 : 2000);
    };

    loadAll();
  }, [credentials]);

  useEffect(() => {
    activeTabRef.current = activeTab;
    setAllModeHasMore(allModeStateRef.current[activeTab].hasMore);
  }, [activeTab]);

  // Tab change: fetch categories (skip if initial load handles it)
  useEffect(() => {
    if (!credentials || initialLoading) return;
    setLoadingCategories(true);
    setSelectedCategory(null);
    setIsAllSelected(false);
    setStreams([]);
    setSeriesInfo(null);
    setSelectedSeries(null);
    fetchCategories(credentials, activeTab)
      .then((cats) => {
        categoriesByTabRef.current[activeTab] = cats;
        setCategories(cats);
      })
      .catch(() => setCategories([]))
      .finally(() => setLoadingCategories(false));
  }, [activeTab, credentials, initialLoading]);

  useEffect(() => {
    if (!credentials || !selectedCategory) return;
    setLoadingStreams(true);
    setSeriesInfo(null);
    setSelectedSeries(null);
    setShowSearch(false);
    setSearchQuery('');
    setInCategorySearch('');
    setIsAllSelected(false);
    fetchStreams(credentials, activeTab, selectedCategory)
      .then(setStreams)
      .catch(() => setStreams([]))
      .finally(() => setLoadingStreams(false));
  }, [selectedCategory, credentials, activeTab]);

  const loadMoreAllContent = useCallback(async (reset = false) => {
    if (!credentials) return;

    const tab = activeTab;
    if (allModeInFlightRef.current[tab]) return;

    allModeInFlightRef.current[tab] = true;
    if (reset) {
      setLoadingStreams(true);
      setStreams([]);
    } else {
      setAllModeLoadingMore(true);
    }

    try {
      let tabCategories = categoriesByTabRef.current[tab];
      if (!tabCategories.length) {
        tabCategories = await fetchCategories(credentials, tab);
        categoriesByTabRef.current[tab] = tabCategories;
        if (activeTabRef.current === tab) setCategories(tabCategories);
      }

      const currentState = allModeStateRef.current[tab];
      const mergedItems = reset ? [] : [...currentState.items];
      let nextCategoryIndex = reset ? 0 : currentState.nextCategoryIndex;
      let loadedInThisBatch = 0;
      let categoryCalls = 0;

      while (
        nextCategoryIndex < tabCategories.length &&
        loadedInThisBatch < ALL_PAGE_TARGET &&
        categoryCalls < ALL_CATEGORY_BATCH
      ) {
        const category = tabCategories[nextCategoryIndex];
        nextCategoryIndex += 1;
        categoryCalls += 1;

        try {
          const categoryStreams = await fetchStreams(credentials, tab, category.category_id);
          if (categoryStreams.length > 0) {
            mergedItems.push(...categoryStreams);
            loadedInThisBatch += categoryStreams.length;
          }
        } catch {
          // تجاهل فشل فئة واحدة وإكمال باقي الدفعة
        }
      }

      const hasMore = nextCategoryIndex < tabCategories.length;
      allModeStateRef.current[tab] = {
        items: mergedItems,
        nextCategoryIndex,
        hasMore,
      };

      setAllHasMoreByTab(prev => ({ ...prev, [tab]: hasMore }));
      setAllStreamsCounts(prev => ({ ...prev, [tab]: mergedItems.length }));

      if (activeTabRef.current === tab) {
        setStreams(mergedItems);
        setAllModeHasMore(hasMore);
      }
    } finally {
      allModeInFlightRef.current[tab] = false;
      if (activeTabRef.current === tab) {
        setLoadingStreams(false);
        setAllModeLoadingMore(false);
      }
    }
  }, [activeTab, credentials]);

  const handleSearch = useCallback((query: string) => {
    setSearchQuery(query);
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    if (!query.trim()) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }
    setIsSearching(true);
    searchTimeout.current = setTimeout(() => {
      if (!credentials) return;
      searchAllContent(credentials, query.trim()).then((results) => {
        setSearchResults(results);
        setIsSearching(false);
      });
    }, 500);
  }, [credentials]);

  /* ── SERVER-SIDE SEARCH: handles in-category search input ── */
  const handleInCategorySearch = useCallback((query: string) => {
    searchGenRef.current += 1; /* invalidate previous search */
    setInCategorySearch(query);
    if (!query.trim()) {
      /* Clear search → back to browse mode */
      setSearchMode('browse');
      setServerSearchResults([]);
      setServerSearchLoading(false);
      setSearchStatus('idle');
    } else {
      /* Enter search mode */
      setSearchMode('search');
      setSearchStatus('searching');
    }
  }, []);

  const handleTabClick = (tab: TabType) => {
    setActiveTab(tab);
    setExpandedTab(expandedTab === tab ? null : tab);
    setShowSearch(false);
    setSearchQuery('');
  };

  const handleAllSelect = useCallback(async () => {
    if (!credentials) return;

    setSelectedCategory(null);
    setIsAllSelected(true);
    setSeriesInfo(null);
    setSelectedSeries(null);
    setShowSearch(false);
    setSearchQuery('');
    setInCategorySearch('');

    const cached = allModeStateRef.current[activeTab];
    if (cached.items.length > 0) {
      setStreams(cached.items);
      setAllModeHasMore(cached.hasMore);
      setAllStreamsCounts(prev => ({ ...prev, [activeTab]: cached.items.length }));
    } else {
      await loadMoreAllContent(true);
    }

    if (window.innerWidth < 768) {
      setSidebarOpen(false);
    }
  }, [credentials, activeTab, loadMoreAllContent]);

  const handleCategorySelect = useCallback((catId: string) => {
    setSelectedCategory(catId);
    setIsAllSelected(false);
    setAllModeLoadingMore(false);
    setShowSearch(false);
    setSearchQuery('');
    // On mobile, close sidebar after selecting
    if (window.innerWidth < 768) {
      setSidebarOpen(false);
    }
  }, []);

  const handleStreamClick = useCallback((item: StreamItem, type?: TabType) => {
    if (!credentials) return;
    const effectiveTab = type || activeTab;

    if (effectiveTab === 'series') {
      setSelectedSeries(item);
      setLoadingStreams(true);
      setShowSearch(false);
      fetchSeriesInfo(credentials, String(item.series_id))
        .then(setSeriesInfo)
        .catch(() => setSeriesInfo(null))
        .finally(() => setLoadingStreams(false));
      return;
    }

    // Instead of playing, show trial prompt
    setTrialPromptItem(item.name);
  }, [credentials, activeTab]);

  const handleEpisodeClick = useCallback((episode: any) => {
    // Instead of playing, show trial prompt
    setTrialPromptItem(episode.title || `الحلقة ${episode.episode_num || ''}`);
  }, []);

  const filteredCategories = useMemo(() => {
    if (!categoryFilter) return categories;
    return categories.filter(c => c.category_name.toLowerCase().includes(categoryFilter.toLowerCase()));
  }, [categories, categoryFilter]);

  /* ── FIX 3: Increased debounce to 400ms to let user finish typing ── */
  const debouncedInCategorySearch = useDebounce(inCategorySearch, 400);

  /* ── FIX 2: Search status state machine with hard timeout ── */
  const [searchStatus, setSearchStatus] = useState<'idle' | 'searching' | 'done' | 'no_results'>('idle');
  /* ── FIX 3: Generation counter to cancel stale search results ── */
  const searchGenRef = useRef(0);

  /* ── AI-ENHANCED SEARCH: translate Arabic queries via AI, then smart-search locally ── */
  useEffect(() => {
    const q = debouncedInCategorySearch.trim();
    if (!q) {
      setSearchMode('browse');
      setServerSearchResults([]);
      setServerSearchLoading(false);
      setSearchStatus('idle');
      return;
    }

    if (!credentials) return;

    const currentGen = searchGenRef.current;
    setServerSearchLoading(true);
    setSearchStatus('searching');

    const doSearch = async () => {
      try {
        let allItems: StreamItem[];
        /* Check cache first — only fetch from server once per content type */
        if (fullContentCacheRef.current[activeTab]) {
          allItems = fullContentCacheRef.current[activeTab]!;
        } else {
          /* Fetch ALL items for this content type from server */
          allItems = await fetchAllStreams(credentials, activeTab);
          /* Store in cache so subsequent searches are instant */
          fullContentCacheRef.current[activeTab] = allItems;
        }

        /* Only apply if this is still the latest search generation */
        if (currentGen !== searchGenRef.current) return;

        /* ── AI TRANSLATION: get English equivalents for Arabic queries ── */
        let searchTerms = [q];
        try {
          const aiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ai-search`;
          const aiResp = await fetch(aiUrl, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
            },
            body: JSON.stringify({ query: q }),
          });
          if (aiResp.ok) {
            const aiData = await aiResp.json();
            if (aiData.translations?.length) {
              searchTerms = [...new Set([q, ...aiData.translations])];
            }
          }
        } catch {
          /* AI unavailable — fallback to original query only */
        }

        if (currentGen !== searchGenRef.current) return;

        /* ── SMART SEARCH: fuzzy + normalized matching with AI-expanded terms ── */
        const index = buildSmartIndex(allItems);
        const allMatchIds = new Set<number>();

        for (const term of searchTerms) {
          const matches = smartSearch(term, index);
          for (const m of matches) allMatchIds.add(m.id);
        }

        const results = allItems.filter((item: StreamItem) =>
          allMatchIds.has((item.stream_id || item.series_id)!)
        );

        setServerSearchResults(results);
        setSearchStatus(results.length === 0 ? 'no_results' : 'done');
      } catch (err) {
        console.error('[Search] Server search failed:', err);
        if (currentGen !== searchGenRef.current) return;
        setServerSearchResults([]);
        setSearchStatus('no_results');
      } finally {
        if (currentGen === searchGenRef.current) {
          setServerSearchLoading(false);
        }
      }
    };

    doSearch();
  }, [debouncedInCategorySearch, credentials, activeTab]);

  /* ── Local filtering for browse mode (no search query) ── */
  const filteredStreams = useMemo(() => {
    /* In search mode, we use serverSearchResults instead */
    if (searchMode === 'search') return streams;
    return streams;
  }, [streams, searchMode]);

  /* (Removed: progressive search in "all" mode — no longer needed with server-side search) */

  /* ── BUG FIX 3: Reset visibleCount when category/search changes ── */
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [selectedCategory, debouncedInCategorySearch, isAllSelected]);

  /* ── BUG FIX 2: Lock total counts on first load — never update again ── */
  useEffect(() => {
    if (streams.length > 0 && isAllSelected && totalCountsRef.current[activeTab] === 0) {
      totalCountsRef.current[activeTab] = streams.length;
    }
  }, [streams, isAllSelected, activeTab]);

  // Update total counts ref when allStreamsCounts increases (more batches loaded)
  useEffect(() => {
    const tab = activeTab;
    if (allStreamsCounts[tab] > totalCountsRef.current[tab]) {
      totalCountsRef.current[tab] = allStreamsCounts[tab];
    }
  }, [allStreamsCounts, activeTab]);

  /* ── Items to render: in search mode use server results, in browse mode use paginated streams ── */
  const displayItems = searchMode === 'search' ? serverSearchResults : filteredStreams;
  const paginatedItems = useMemo(() => displayItems.slice(0, visibleCount), [displayItems, visibleCount]);
  const hasMorePages = visibleCount < displayItems.length;

  // Trial prompt overlay instead of video player
  if (trialPromptItem) {
    return (
      <div className="fixed inset-0 z-50 bg-background/95 backdrop-blur-sm flex items-center justify-center animate-fade-in" dir="rtl">
        <div className="max-w-md mx-auto px-6 text-center">
          <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-6">
            <svg width="36" height="36" viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="2" className="text-primary">
              <circle cx="18" cy="18" r="15" />
              <path d="M18 10V18L23 23" strokeLinecap="round" />
            </svg>
          </div>
          <h2 className="font-display text-2xl font-black text-foreground mb-3">اطلب تجربة للاشتراك مجاناً</h2>
          <p className="font-body text-muted-foreground mb-2">
            <span className="text-foreground font-bold">{trialPromptItem}</span>
          </p>
          <p className="font-body text-sm text-muted-foreground mb-8">
            للمشاهدة، يرجى الاشتراك أو طلب تجربة مجانية
          </p>
          <div className="flex flex-col gap-3">
            <button
              onClick={() => {
                setTrialPromptItem(null);
                document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' });
                navigate('/');
              }}
              className="px-8 py-3.5 rounded-xl font-display font-bold text-base hover:brightness-110 transition-all shadow-lg text-white"
              style={{ background: '#E50914', boxShadow: '0 8px 25px rgba(229,9,20,0.3)' }}
            >
              اشترك الآن
            </button>
            <button
              onClick={() => {
                setTrialPromptItem(null);
                navigate('/free-trial');
              }}
              className="px-8 py-3.5 rounded-xl bg-trial text-trial-foreground font-display font-bold text-base hover:brightness-110 transition-all shadow-lg shadow-trial/25"
            >
              🎁 طلب تجربة مجانية
            </button>
            <button
              onClick={() => setTrialPromptItem(null)}
              className="px-8 py-3 rounded-xl bg-card text-foreground font-body text-sm hover:bg-muted transition-colors border border-border"
            >
              رجوع
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (playerUrl) {
    return <VideoPlayer url={playerUrl} title={playerTitle} streamType={playerStreamType} onClose={() => setPlayerUrl(null)} />;
  }

  // Show initial loading progress screen
  if (initialLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center" dir="rtl">
        <div className="w-full max-w-md px-6 text-center">
          <h1 className="font-display text-2xl font-bold text-foreground mb-2">SUPREME</h1>
          <p className="font-body text-sm text-muted-foreground mb-8">جاري تحميل المحتوى</p>
          
          <div className="relative w-full h-3 rounded-full bg-muted overflow-hidden mb-4">
            <div
              className="h-full rounded-full bg-primary transition-all duration-500 ease-out"
              style={{ width: `${loadProgress}%` }}
            />
          </div>
          
          <div className="flex items-center justify-between mb-2">
            <span className="font-body text-xs text-muted-foreground">{loadMessage}</span>
            <span className="font-display text-sm font-bold text-primary">{loadProgress}%</span>
          </div>
        </div>
      </div>
    );
  }


  return (
    <div className="min-h-screen bg-background flex" dir="rtl">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-background/60 backdrop-blur-sm z-30 md:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed md:static top-0 right-0 h-full z-40 bg-card border-l border-border flex flex-col transition-all duration-300 overflow-hidden ${
          sidebarOpen ? 'w-72' : 'w-0 md:w-72'
        }`}
      >
        {/* Header */}
        <div className="p-4 border-b border-border flex items-center justify-between shrink-0">
          <div>
            <h1 className="font-display text-xl font-bold text-foreground">تصفح المحتوى</h1>
            <p className="font-body text-xs text-muted-foreground">اختر الفئة</p>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="w-8 h-8 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors md:hidden"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M4 4L12 12M12 4L4 12" />
            </svg>
          </button>
        </div>

        {/* Tabs + Categories */}
        <nav className="flex-1 overflow-y-auto">
          {TAB_CONFIG.map((tab) => (
            <div key={tab.key}>
              {/* Tab header */}
              <button
                onClick={() => handleTabClick(tab.key)}
                className={`w-full flex items-center gap-3 px-4 py-3 font-display text-sm transition-all border-b border-border/50 ${
                  activeTab === tab.key
                    ? 'bg-primary/10 text-primary'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                }`}
              >
                {tab.icon}
                <span className="flex-1 text-right">{tab.label}</span>
                <svg
                  width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"
                  className={`transition-transform duration-200 ${expandedTab === tab.key ? 'rotate-90' : ''}`}
                >
                  <path d="M5 3L9 7L5 11" />
                </svg>
              </button>

              {/* Categories list */}
              {expandedTab === tab.key && activeTab === tab.key && (
                <div className="bg-background/50">
                  {/* Category filter */}
                  {categories.length > 10 && (
                    <div className="px-3 py-2">
                      <input
                        type="text"
                        placeholder="فلترة الفئات..."
                        value={categoryFilter}
                        onChange={(e) => setCategoryFilter(e.target.value)}
                        className="w-full bg-muted/50 border-none rounded-md py-1.5 px-3 text-xs font-body text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/30"
                      />
                    </div>
                  )}
                  
                  {loadingCategories ? (
                    <div className="px-4 py-3 space-y-2">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <div key={i} className="h-7 rounded bg-muted animate-pulse" />
                      ))}
                    </div>
                  ) : (
                    <div className="max-h-[50vh] overflow-y-auto">
                      {/* "All" option */}
                      <button
                        onClick={handleAllSelect}
                        className={`w-full flex items-center justify-between px-6 py-2.5 font-body text-xs font-bold transition-all border-b border-border/30 ${
                          isAllSelected && !selectedCategory
                            ? 'bg-primary text-primary-foreground'
                            : 'text-foreground hover:bg-muted'
                        }`}
                      >
                        <span className="truncate flex-1 text-right">
                          {activeTab === 'live' ? 'كل القنوات' : activeTab === 'vod' ? 'كل الأفلام' : 'كل المسلسلات'}
                        </span>
                        {/* Count badge hidden as requested */}
                      </button>
                      {filteredCategories.map((cat) => (
                        <button
                          key={cat.category_id}
                          onClick={() => handleCategorySelect(cat.category_id)}
                          className={`w-full flex items-center justify-between px-6 py-2 font-body text-xs transition-all ${
                            selectedCategory === cat.category_id
                              ? 'bg-primary text-primary-foreground'
                              : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                          }`}
                        >
                          <span className="truncate flex-1 text-right">{cat.category_name}</span>
                        </button>
                      ))}
                      {filteredCategories.length === 0 && (
                        <p className="px-6 py-3 text-xs text-muted-foreground">لا توجد فئات</p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </nav>

        {/* Version + Logout */}
        <div className="p-3 border-t border-border shrink-0">
          <p className="text-center font-body text-xs text-muted-foreground mb-2">الإصدار 2.3.0</p>
          <button
            onClick={logout}
            className="w-full px-4 py-2.5 rounded-md font-display text-sm text-muted-foreground hover:bg-destructive hover:text-destructive-foreground transition-all"
          >
            تسجيل الخروج
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-h-screen overflow-hidden">
        {/* Top bar: back to store + hamburger + search */}
        <div className="border-b border-border bg-card/80 backdrop-blur-sm px-3 py-2.5 flex items-center gap-2 shrink-0 sticky top-0 z-20">
          {/* Back to store */}
          <button
            onClick={() => navigate('/')}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 font-display text-xs font-bold transition-colors shrink-0"
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M5 3L9 7L5 11" />
            </svg>
            المتجر
          </button>

          {/* Hamburger (mobile) */}
          <button
            onClick={() => setSidebarOpen(true)}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors md:hidden shrink-0"
          >
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M3 5H17M3 10H17M3 15H17" />
            </svg>
          </button>

          {/* Current section label */}
          <h2 className="font-display text-sm text-foreground truncate flex-1">
            {isAllSelected && !selectedCategory
              ? (activeTab === 'live' ? 'كل القنوات' : activeTab === 'vod' ? 'كل الأفلام' : 'كل المسلسلات')
              : selectedCategory
                ? categories.find(c => c.category_id === selectedCategory)?.category_name || ''
                : TAB_CONFIG.find(t => t.key === activeTab)?.label}
          </h2>
        </div>

        {/* Search bar (when a category is selected) */}
        {(selectedCategory || isAllSelected) && (
          <div className="px-3 py-2 border-b border-border/50 bg-card/50 shrink-0">
            <div className="relative">
              <svg className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
                <circle cx="7" cy="7" r="5" />
                <path d="M11 11L14 14" strokeLinecap="round" />
              </svg>
              <input
                type="text"
                placeholder={`بحث في ${isAllSelected ? (activeTab === 'live' ? 'كل القنوات' : activeTab === 'vod' ? 'كل الأفلام' : 'كل المسلسلات') : categories.find(c => c.category_id === selectedCategory)?.category_name || 'الفئة'}...`}
                value={inCategorySearch}
                onChange={(e) => handleInCategorySearch(e.target.value)}
                className="w-full bg-muted border-none rounded-lg py-2.5 pr-9 pl-3 text-sm font-body text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
              />
              {inCategorySearch && (
                <button
                  onClick={() => handleInCategorySearch('')}
                  className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <path d="M3 3L11 11M11 3L3 11" />
                  </svg>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Content area */}
        {showSearch && searchQuery ? (
          // Search results — not virtualized (small result sets)
          <div className="flex-1 overflow-y-auto p-4">
            <SearchResults
              results={searchResults}
              isSearching={isSearching}
              query={searchQuery}
              onItemClick={handleStreamClick}
            />
          </div>
        ) : !selectedCategory && !isAllSelected ? (
          <div className="flex-1 overflow-y-auto p-4">
            <div className="p-6 animate-fade-in">
              <h2 className="font-display text-xl font-bold text-foreground mb-2 text-center">اختر نوع المحتوى</h2>
              <p className="font-body text-sm text-muted-foreground text-center mb-8">اضغط على أي قسم ثم اختر الفئة لتصفح المحتوى</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-3xl mx-auto">
                {TAB_CONFIG.map((tab) => (
                  <button
                    key={tab.key}
                    onClick={() => { handleTabClick(tab.key); setSidebarOpen(true); }}
                    className={`group relative p-6 rounded-2xl border transition-all duration-300 text-center hover:-translate-y-1 hover:shadow-xl ${
                      activeTab === tab.key
                        ? 'bg-primary/10 border-primary/40 shadow-lg shadow-primary/10'
                        : 'bg-card border-border/50 hover:border-primary/30 hover:shadow-primary/5'
                    }`}
                  >
                    <div className="flex justify-center mb-4 text-primary group-hover:scale-110 transition-transform">
                      {React.cloneElement(tab.icon as React.ReactElement, { width: 32, height: 32 })}
                    </div>
                    <h3 className="font-display text-base font-bold text-foreground mb-2">{tab.label}</h3>
                    <div className="flex items-center justify-center gap-1.5 text-primary/70 group-hover:text-primary transition-colors">
                      <span className="font-body text-xs">اضغط لعرض الفئات</span>
                      <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" className="rotate-180 transition-transform group-hover:-translate-x-1">
                        <path d="M5 3L9 7L5 11" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : seriesInfo && selectedSeries ? (
          <div className="flex-1 overflow-y-auto p-4">
            <SeriesDetail
              info={seriesInfo}
              title={selectedSeries.name}
              onBack={() => { setSeriesInfo(null); setSelectedSeries(null); }}
              onEpisodeClick={handleEpisodeClick}
            />
          </div>
        ) : loadingStreams ? (
          <div className="flex-1 overflow-y-auto p-4">
            <div className={`grid gap-3 ${isAllSelected ? 'grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8' : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6'}`}>
              {Array.from({ length: 12 }).map((_, i) => (
                <div key={i} className="aspect-[2/3] rounded-lg bg-muted animate-pulse" />
              ))}
            </div>
          </div>
        ) : (
          /* ══════════════════════════════════════════
           * BUG FIX 3: LOAD MORE PAGINATION
           * Renders first `visibleCount` items normally.
           * No virtual scroll, no ghost divs.
           * ══════════════════════════════════════════ */
          <div className="flex-1 overflow-y-auto">
            <div className="p-4">
              {/* SERVER-SIDE SEARCH: show spinner while fetching from server */}
              {searchMode === 'search' && serverSearchLoading ? (
                <div className="flex flex-col items-center justify-center py-16 gap-3">
                  <div className="relative w-10 h-10">
                    <div className="absolute inset-0 rounded-full border-[3px] border-primary/20" />
                    <div className="absolute inset-0 rounded-full border-[3px] border-transparent border-t-primary animate-spin" />
                  </div>
                  <p className="font-body text-sm text-muted-foreground">
                    جاري البحث عن "{inCategorySearch}"...
                  </p>
                </div>
              ) : searchMode === 'search' && !serverSearchLoading && serverSearchResults.length === 0 ? (
                /* No results from server */
                <div className="flex flex-col items-center justify-center py-16 gap-2">
                  <svg className="text-muted-foreground/40" width="40" height="40" viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1.5">
                    <circle cx="18" cy="18" r="12" />
                    <path d="M27 27L35 35" strokeLinecap="round" />
                    <path d="M12 18H24" strokeLinecap="round" />
                  </svg>
                  <p className="font-body text-lg text-muted-foreground">لا توجد نتائج لـ "{inCategorySearch}"</p>
                  <p className="font-body text-sm text-muted-foreground/70">جرّب كلمة مختلفة أو تحقق من التهجئة</p>
                </div>
              ) : searchMode === 'search' && serverSearchResults.length > 0 ? (
                /* Server search results — show all with load more */
                <>
                  <div className={`grid gap-3 ${isAllSelected ? 'grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8' : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6'}`}>
                    {paginatedItems.map((item) => (
                      <MemoizedContentCard
                        key={item.stream_id || item.series_id}
                        item={item}
                        onClick={() => handleStreamClick(item)}
                      />
                    ))}
                  </div>
                  {/* Load more for search results pagination */}
                  {hasMorePages && (
                    <div className="flex justify-center py-8">
                      <button
                        onClick={() => setVisibleCount(prev => prev + PAGE_SIZE)}
                        className="px-8 py-3 rounded-xl bg-gradient-to-l from-primary to-primary/80 text-primary-foreground font-display text-sm font-bold hover:brightness-110 transition-all shadow-lg shadow-primary/25"
                      >
                        عرض المزيد
                      </button>
                    </div>
                  )}
                </>
              ) : displayItems.length > 0 ? (
                /* BROWSE MODE: paginated content */
                <>
                  <div className={`grid gap-3 ${isAllSelected ? 'grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8' : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6'}`}>
                    {paginatedItems.map((item) => (
                      <MemoizedContentCard
                        key={item.stream_id || item.series_id}
                        item={item}
                        onClick={() => handleStreamClick(item)}
                      />
                    ))}
                  </div>
                  {/* Load more button — only in browse mode */}
                  {hasMorePages && (
                    <div className="flex justify-center py-8">
                      <button
                        onClick={() => setVisibleCount(prev => prev + PAGE_SIZE)}
                        className="px-8 py-3 rounded-xl bg-gradient-to-l from-primary to-primary/80 text-primary-foreground font-display text-sm font-bold hover:brightness-110 transition-all shadow-lg shadow-primary/25"
                      >
                        عرض المزيد
                      </button>
                    </div>
                  )}
                </>
              ) : (
                /* Empty category */
                <div className="flex flex-col items-center justify-center py-16 gap-2">
                  <svg className="text-muted-foreground/40" width="40" height="40" viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1.5">
                    <circle cx="18" cy="18" r="12" />
                    <path d="M27 27L35 35" strokeLinecap="round" />
                    <path d="M12 18H24" strokeLinecap="round" />
                  </svg>
                  <p className="font-body text-sm text-muted-foreground">لا يوجد محتوى في هذه الفئة</p>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

// Search Results Component
const SearchResults: React.FC<{
  results: { type: 'live' | 'vod' | 'series'; items: any[] }[];
  isSearching: boolean;
  query: string;
  onItemClick: (item: any, type: TabType) => void;
}> = ({ results, isSearching, query, onItemClick }) => {
  const typeLabels = { live: 'القنوات', vod: 'الأفلام', series: 'المسلسلات' };

  if (isSearching) {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <div className="w-10 h-10 rounded-full border-3 border-primary/30 border-t-primary animate-spin mb-4" />
        <p className="font-body text-sm text-muted-foreground">جاري البحث عن "{query}"...</p>
      </div>
    );
  }

  const hasResults = results.some(r => r.items.length > 0);

  if (!hasResults) {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <svg className="mb-4 text-muted-foreground/50" width="40" height="40" viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1.5">
          <circle cx="18" cy="18" r="12" />
          <path d="M27 27L35 35" strokeLinecap="round" />
          <path d="M12 18H24" strokeLinecap="round" />
        </svg>
        <p className="font-body text-sm text-muted-foreground">لا توجد نتائج لـ "{query}"</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {results.filter(r => r.items.length > 0).map(({ type, items }) => (
        <div key={type}>
          <h3 className="font-display text-sm text-foreground mb-3 flex items-center gap-2">
            <span className="px-2 py-0.5 rounded bg-primary/10 text-primary text-xs">{items.length}</span>
            {typeLabels[type]}
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
            {items.map((item: any) => (
              <MemoizedContentCard
                key={item.stream_id || item.series_id}
                item={item}
                onClick={() => onItemClick(item, type)}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};

const optimizeImageUrl = (url: string): string => {
  if (!url) return url;
  return url.replace(/\/w600_and_h900_bestv2\//, '/w200/');
};

const proxyImageUrl = (url: string): string => {
  if (!url) return FALLBACK_IMG;
  const optimized = optimizeImageUrl(url);
  // If HTTP, proxy through edge function to avoid mixed content blocking
  if (optimized.startsWith('http://')) {
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
    return `${supabaseUrl}/functions/v1/image-proxy?url=${encodeURIComponent(optimized)}`;
  }
  return optimized;
};

/* ── ContentCard wrapped in React.memo to prevent unnecessary re-renders ── */
const ContentCard: React.FC<{ item: StreamItem; onClick: () => void }> = ({ item, onClick }) => {
  const [imgError, setImgError] = useState(false);
  const rawImg = item.stream_icon || item.cover;
  const imgSrc = (!imgError && rawImg) ? proxyImageUrl(rawImg) : FALLBACK_IMG;

  return (
    <button
      onClick={onClick}
      className="group relative aspect-[2/3] rounded-lg overflow-hidden bg-card border border-border hover:border-primary/50 transition-all duration-300"
    >
      <img
        src={imgSrc}
        alt={item.name}
        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
        onError={() => setImgError(true)}
        loading="lazy"
        decoding="async"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
      <div className="absolute bottom-0 left-0 right-0 p-2 bg-gradient-to-t from-background/90 to-transparent">
        <p className="font-body text-xs text-foreground truncate">{item.name}</p>
      </div>
      <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300">
        <div className="px-3 py-2 rounded-lg bg-primary/90 flex items-center justify-center">
          <span className="font-display text-xs text-primary-foreground font-bold">اطلب تجربة</span>
        </div>
      </div>
    </button>
  );
};

/* React.memo — only re-render when item id or onClick reference changes */
const MemoizedContentCard = React.memo(ContentCard, (prev, next) => {
  return (
    (prev.item.stream_id || prev.item.series_id) === (next.item.stream_id || next.item.series_id) &&
    prev.onClick === next.onClick
  );
});

const SeriesDetail: React.FC<{
  info: any;
  title: string;
  onBack: () => void;
  onEpisodeClick: (episode: any) => void;
}> = ({ info, title, onBack, onEpisodeClick }) => {
  const seasons = info?.episodes ? Object.keys(info.episodes) : [];
  const [activeSeason, setActiveSeason] = useState(seasons[0] || '');
  const episodes = info?.episodes?.[activeSeason] || [];

  return (
    <div className="animate-fade-in">
      <button onClick={onBack} className="mb-4 flex items-center gap-2 text-muted-foreground hover:text-foreground font-body transition-colors">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M6 12L10 8L6 4" />
        </svg>
        رجوع
      </button>

      <h2 className="font-display text-xl font-bold text-foreground mb-4">{title}</h2>

      {seasons.length > 1 && (
        <div className="flex gap-2 mb-4 overflow-x-auto">
          {seasons.map((s) => (
            <button
              key={s}
              onClick={() => setActiveSeason(s)}
              className={`shrink-0 px-3 py-1.5 rounded-md font-body text-xs transition-all ${
                activeSeason === s
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted text-muted-foreground hover:bg-accent'
              }`}
            >
              الموسم {s}
            </button>
          ))}
        </div>
      )}

      <div className="space-y-2">
        {episodes.map((ep: any, idx: number) => (
          <button
            key={ep.id || idx}
            onClick={() => onEpisodeClick(ep)}
            className="w-full flex items-center gap-3 p-3 rounded-lg bg-card border border-border hover:border-primary/50 transition-all text-right"
          >
            <div className="w-9 h-9 rounded-full bg-muted flex items-center justify-center shrink-0">
              <span className="font-display text-xs text-muted-foreground">{ep.episode_num || idx + 1}</span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-body text-sm text-foreground truncate">{ep.title || `الحلقة ${ep.episode_num || idx + 1}`}</p>
              {ep.info?.duration && (
                <p className="font-body text-xs text-muted-foreground">{ep.info.duration}</p>
              )}
            </div>
            <span className="font-display text-[10px] text-primary font-bold shrink-0 px-2 py-1 rounded bg-primary/10">اطلب تجربة</span>
          </button>
        ))}
      </div>
    </div>
  );
};

export default Dashboard;
