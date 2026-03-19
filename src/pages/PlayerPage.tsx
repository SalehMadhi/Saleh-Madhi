/**
 * Standalone IPTV Player page — /player
 * Users enter Xtream credentials (server, username, password) to browse and play content.
 * Independent from the main subscription system.
 */
import { useState, useEffect, useCallback, useMemo, memo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import VideoPlayer from '@/components/VideoPlayer';
import { supabase } from '@/integrations/supabase/client';
import { Loader2, Search, ArrowRight, LogOut, Tv, Film, Clapperboard, ChevronDown } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';
import { useDebounce } from '@/hooks/useDebounce';

// ── Types ──
interface XtreamCredentials {
  server: string;
  username: string;
  password: string;
}

interface UserInfo {
  status: string;
  exp_date: string;
  max_connections: string;
  active_cons: string;
}

interface Category {
  category_id: string;
  category_name: string;
}

interface Channel {
  stream_id: number;
  name: string;
  stream_icon: string;
  category_id: string;
}

interface VodStream {
  stream_id: number;
  name: string;
  stream_icon: string;
  category_id: string;
  rating: string;
  container_extension?: string;
}

interface Series {
  series_id: number;
  name: string;
  cover: string;
  category_id: string;
  rating: string;
}

interface SeriesEpisode {
  id?: number;
  title?: string;
  container_extension?: string;
  info?: {
    container_extension?: string;
  };
}

interface SeriesInfoResponse {
  episodes?: Record<string, SeriesEpisode[]>;
}

type ContentType = 'live' | 'movies' | 'series';
type PlayerState = 'setup' | 'verifying' | 'ready' | 'error';

// ── Constants ──
const STORAGE_KEY = 'supr4k_player_credentials';
const CHANNELS_KEY = 'supr4k_iptv_channels';
const PAGE_SIZE = 10;

// ── Helpers ──
async function proxyFetch<T>(url: string): Promise<T | null> {
  try {
    const { data, error } = await supabase.functions.invoke('iptv-proxy', {
      body: { url },
    });
    if (error) return null;
    if (data && typeof data === 'object' && 'proxy_body' in data) {
      try { return JSON.parse(data.proxy_body) as T; } catch { return data as T; }
    }
    return data as T;
  } catch {
    return null;
  }
}

function buildApiUrl(creds: XtreamCredentials, action: string, extra?: Record<string, string>): string {
  const server = creds.server.replace(/\/$/, '');
  const params = new URLSearchParams({ username: creds.username, password: creds.password, action, ...extra });
  return `${server}/player_api.php?${params}`;
}

function buildStreamUrl(
  creds: XtreamCredentials,
  type: ContentType,
  streamId: number,
  extension?: string,
): string {
  const server = creds.server.replace(/\/$/, '');
  const ext = type === 'live' ? 'm3u8' : (extension || 'mp4');
  const path = type === 'live' ? 'live' : type === 'movies' ? 'movie' : 'series';
  return `${server}/${path}/${creds.username}/${creds.password}/${streamId}.${ext}`;
}

async function fetchSeriesInfo(creds: XtreamCredentials, seriesId: number): Promise<SeriesInfoResponse | null> {
  return proxyFetch<SeriesInfoResponse>(buildApiUrl(creds, 'get_series_info', { series_id: String(seriesId) }));
}

function saveCredentials(creds: XtreamCredentials) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(creds));
}
function loadCredentials(): XtreamCredentials | null {
  try { const r = localStorage.getItem(STORAGE_KEY); return r ? JSON.parse(r) : null; } catch { return null; }
}
function clearCredentials() { localStorage.removeItem(STORAGE_KEY); }

// ── Supabase credentials helpers ──
async function saveCredsToSupabase(creds: XtreamCredentials): Promise<void> {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { error } = await supabase.from('user_iptv_credentials' as any).upsert({
      user_id: user.id,
      server_url: creds.server,
      username: creds.username,
      password: creds.password,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id' });
    if (error) console.warn('[IPTV] Failed to save creds to cloud:', error.message);
  } catch { /* silent */ }
}

async function loadCredsFromSupabase(): Promise<XtreamCredentials | null> {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;
    const { data, error } = await supabase
      .from('user_iptv_credentials' as any)
      .select('server_url, username, password')
      .eq('user_id', user.id)
      .maybeSingle();
    if (error || !data) return null;
    return { server: (data as any).server_url, username: (data as any).username, password: (data as any).password };
  } catch { return null; }
}

async function deleteCredsFromSupabase(): Promise<void> {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    await supabase.from('user_iptv_credentials' as any).delete().eq('user_id', user.id);
  } catch { /* silent */ }
}

const FALLBACK_IMG = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="200" height="280" fill="%231A1D23"><rect width="200" height="280"/><text x="100" y="140" text-anchor="middle" fill="%23888B94" font-size="14" font-family="sans-serif">لا صورة</text></svg>';

// ── Setup Screen ──
function SetupScreen({ onSubmit, loading, error, prefilled }: { onSubmit: (c: XtreamCredentials) => void; loading: boolean; error: string | null; prefilled?: XtreamCredentials | null }) {
  const [mode, setMode] = useState<'choose' | 'manual'>(prefilled ? 'choose' : 'manual');
  const [server, setServer] = useState(prefilled?.server || 'http://');
  const [username, setUsername] = useState(prefilled?.username || '');
  const [password, setPassword] = useState(prefilled?.password || '');
  const navigate = useNavigate();

  // If prefilled and user chose "choose", show choice screen
  if (mode === 'choose' && prefilled && !loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4" dir="rtl">
        <div className="w-full max-w-md space-y-6">
          <div className="text-center space-y-3">
            <div className="mx-auto w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center border border-primary/20">
              <Tv className="h-8 w-8 text-primary" />
            </div>
            <h1 className="text-2xl font-bold text-foreground">بـرو فليكس</h1>
            <p className="text-muted-foreground text-sm">اختر طريقة الدخول</p>
          </div>

          <div className="space-y-3">
            <button
              onClick={() => onSubmit(prefilled)}
              className="w-full p-5 rounded-2xl bg-primary/10 border border-primary/30 hover:bg-primary/20 transition-all text-right space-y-2"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center shrink-0">
                  <Tv className="h-5 w-5 text-primary" />
                </div>
                <div className="flex-1">
                  <p className="font-bold text-foreground">استخدام اشتراكك الحالي</p>
                  <p className="text-xs text-muted-foreground mt-0.5">دخول مباشر بنفس بيانات اشتراكك</p>
                </div>
                <ArrowRight className="h-5 w-5 text-primary rotate-180" />
              </div>
            </button>

            <button
              onClick={() => setMode('manual')}
              className="w-full p-5 rounded-2xl bg-card/80 border border-border/50 hover:bg-muted/50 transition-all text-right space-y-2"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-muted/50 flex items-center justify-center shrink-0">
                  <LogOut className="h-5 w-5 text-muted-foreground" />
                </div>
                <div className="flex-1">
                  <p className="font-bold text-foreground">تسجيل بحساب جديد</p>
                  <p className="text-xs text-muted-foreground mt-0.5">إدخال بيانات سيرفر واشتراك مختلف</p>
                </div>
                <ArrowRight className="h-5 w-5 text-muted-foreground rotate-180" />
              </div>
            </button>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm text-center">
              {error}
            </div>
          )}

          <div className="text-center">
            <Button variant="ghost" size="sm" onClick={() => navigate('/')} className="text-muted-foreground">
              <ArrowRight className="h-4 w-4 ml-1" /> العودة للمتجر
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Loading state while verifying prefilled credentials
  if (loading && mode === 'choose') {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4" dir="rtl">
        <div className="text-center space-y-4">
          <Loader2 className="h-10 w-10 animate-spin text-primary mx-auto" />
          <p className="text-muted-foreground">جاري التحقق من اشتراكك...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4" dir="rtl">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-3">
          <div className="mx-auto w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center border border-primary/20">
            <Tv className="h-8 w-8 text-primary" />
          </div>
          <h1 className="text-2xl font-bold text-foreground">بـرو فليكس</h1>
          <p className="text-muted-foreground text-sm">أدخل بيانات اشتراكك لبدء المشاهدة</p>
        </div>

        <div className="bg-card/80 border border-border/50 rounded-2xl p-6 space-y-4 backdrop-blur-sm">
          <div className="space-y-2">
            <label className="text-sm text-muted-foreground">رابط السيرفر</label>
            <Input value={server} onChange={e => setServer(e.target.value)} placeholder="http://example.com" dir="ltr" className="text-left" />
          </div>
          <div className="space-y-2">
            <label className="text-sm text-muted-foreground">اسم المستخدم</label>
            <Input value={username} onChange={e => setUsername(e.target.value)} placeholder="username" dir="ltr" className="text-left" />
          </div>
          <div className="space-y-2">
            <label className="text-sm text-muted-foreground">كلمة المرور</label>
            <Input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="password" dir="ltr" className="text-left" />
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm text-center">
              {error}
            </div>
          )}

          <Button
            className="w-full h-12"
            onClick={() => { if (server && username && password) onSubmit({ server: server.trim(), username: username.trim(), password: password.trim() }); }}
            disabled={loading || !server || !username || !password}
          >
            {loading ? <><Loader2 className="h-5 w-5 animate-spin ml-2" /> جاري التحقق...</> : 'ابدأ المشاهدة'}
          </Button>
        </div>

        <p className="text-center text-xs text-muted-foreground">بياناتك محفوظة بأمان في حسابك</p>

        <div className="text-center">
          {prefilled ? (
            <Button variant="ghost" size="sm" onClick={() => setMode('choose')} className="text-muted-foreground">
              <ArrowRight className="h-4 w-4 ml-1" /> رجوع
            </Button>
          ) : (
            <Button variant="ghost" size="sm" onClick={() => navigate('/')} className="text-muted-foreground">
              <ArrowRight className="h-4 w-4 ml-1" /> العودة للمتجر
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Content Card (memoized) ──
const ContentCard = memo(function ContentCard({ image, title, subtitle, onClick }: { image?: string; title: string; subtitle?: string; onClick: () => void }) {
  const [imgError, setImgError] = useState(false);
  const proxyImage = image && !imgError
    ? `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/image-proxy?url=${encodeURIComponent(image)}`
    : FALLBACK_IMG;

  return (
    <button onClick={onClick} className="group text-right w-full">
      <div className="aspect-[2/3] rounded-xl overflow-hidden bg-muted/30 border border-border/30 mb-2 transition-all group-hover:border-primary/40 group-hover:scale-[1.02]">
        <img
          src={proxyImage}
          alt={title}
          className="w-full h-full object-cover"
          loading="lazy"
          onError={() => setImgError(true)}
        />
      </div>
      <p className="text-sm font-medium text-foreground truncate">{title}</p>
      {subtitle && <p className="text-xs text-muted-foreground truncate">{subtitle}</p>}
    </button>
  );
});

// ── Loading Skeleton ──
function ContentSkeleton() {
  return (
    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3">
      {Array.from({ length: 12 }).map((_, i) => (
        <div key={i} className="space-y-2">
          <Skeleton className="aspect-[2/3] rounded-xl w-full" />
          <Skeleton className="h-4 w-3/4 rounded" />
        </div>
      ))}
    </div>
  );
}

// ── Main Player Component ──
export default function PlayerPage() {
  const navigate = useNavigate();
  const [playerState, setPlayerState] = useState<PlayerState>('setup');
  const [credentials, setCredentials] = useState<XtreamCredentials | null>(null);
  const [userInfo, setUserInfo] = useState<UserInfo | null>(null);
  const [setupError, setSetupError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);

  const [contentType, setContentType] = useState<ContentType>('live');
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebounce(searchQuery, 300);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const [channels, setChannels] = useState<Channel[]>([]);
  const [movies, setMovies] = useState<VodStream[]>([]);
  const [series, setSeries] = useState<Series[]>([]);
  const [loading, setLoading] = useState(false);

  const [activeStream, setActiveStream] = useState<{ url: string; title: string } | null>(null);

  // ── URL params for prefilled credentials ──
  const [searchParams] = useSearchParams();
  const prefilledCreds = useMemo(() => {
    const server = searchParams.get('server');
    const username = searchParams.get('username');
    const password = searchParams.get('password');
    if (server && username && password) return { server, username, password };
    return null;
  }, [searchParams]);

  // ── Load saved credentials on mount ──
  useEffect(() => {
    if (prefilledCreds) return;
    (async () => {
      // Try Supabase first, localStorage as fallback
      const cloudCreds = await loadCredsFromSupabase();
      if (cloudCreds) {
        // Also update localStorage as fallback
        saveCredentials(cloudCreds);
        verifyAndLoad(cloudCreds);
        return;
      }
      const saved = loadCredentials();
      if (saved) verifyAndLoad(saved);
    })();
  }, []);

  // ── Reset visibleCount on category/search/type change ──
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [selectedCategory, debouncedSearch, contentType]);

  // ── Verify & load ──
  const verifyAndLoad = useCallback(async (creds: XtreamCredentials) => {
    setVerifying(true);
    setSetupError(null);

    const authUrl = buildApiUrl(creds, 'authenticate');
    const authData = await proxyFetch<{ user_info: UserInfo }>(authUrl);

    if (!authData) {
      setSetupError('تعذر الاتصال بالسيرفر — تأكد من رابط السيرفر وبيانات الدخول');
      setVerifying(false);
      return;
    }

    if (authData.user_info?.status === 'Expired') {
      setSetupError('اشتراكك منتهي — يرجى تجديده من صفحة الباقات');
      setVerifying(false);
      return;
    }

    setCredentials(creds);
    setUserInfo(authData.user_info);
    saveCredentials(creds);
    // Save to Supabase in background
    saveCredsToSupabase(creds);
    setPlayerState('ready');
    setVerifying(false);

    loadContent(creds, 'live');
  }, []);

  // ── Load content ──
  const loadContent = useCallback(async (creds: XtreamCredentials, type: ContentType) => {
    setLoading(true);
    setCategories([]);

    const actionMap = {
      live: { cat: 'get_live_categories', streams: 'get_live_streams' },
      movies: { cat: 'get_vod_categories', streams: 'get_vod_streams' },
      series: { cat: 'get_series_categories', streams: 'get_series' },
    };

    const { cat, streams } = actionMap[type];

    const [catsData, streamsData] = await Promise.all([
      proxyFetch<Category[]>(buildApiUrl(creds, cat)),
      proxyFetch<(Channel | VodStream | Series)[]>(buildApiUrl(creds, streams)),
    ]);

    if (catsData) setCategories(catsData);
    if (streamsData && Array.isArray(streamsData)) {
      if (type === 'live') { setChannels(streamsData as Channel[]); try { localStorage.setItem(CHANNELS_KEY, JSON.stringify(streamsData)); } catch { /* quota exceeded */ } }
      if (type === 'movies') setMovies(streamsData as VodStream[]);
      if (type === 'series') setSeries(streamsData as Series[]);
    }
    setLoading(false);
  }, []);

  // ── Change content type ──
  const handleContentTypeChange = useCallback((type: ContentType) => {
    setContentType(type);
    setSelectedCategory('all');
    setSearchQuery('');
    if (credentials) loadContent(credentials, type);
  }, [credentials, loadContent]);

  // ── Play ──
  const handlePlay = useCallback(async (id: number, title: string, extension?: string) => {
    if (!credentials) return;

    if (contentType === 'live') {
      try { localStorage.setItem(CHANNELS_KEY, JSON.stringify(channels)); } catch { /* quota */ }
      navigate(`/channel/${id}`, { state: { channel: channels.find(c => c.stream_id === id), credentials } });
      return;
    }

    let streamId = id;
    let streamExtension = extension;

    if (contentType === 'series') {
      const seriesInfo = await fetchSeriesInfo(credentials, id);
      const firstSeason = Object.keys(seriesInfo?.episodes || {})[0];
      const firstEpisode = firstSeason ? seriesInfo?.episodes?.[firstSeason]?.[0] : undefined;

      if (!firstEpisode?.id) {
        toast.error('تعذر العثور على حلقة قابلة للتشغيل لهذا المسلسل');
        return;
      }

      streamId = firstEpisode.id;
      streamExtension = firstEpisode.container_extension || firstEpisode.info?.container_extension || 'mp4';
    }

    const directUrl = buildStreamUrl(credentials, contentType, streamId, streamExtension);
    const proxyBase = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/video-proxy`;
    const anonKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
    const proxiedUrl = `${proxyBase}?apikey=${encodeURIComponent(anonKey)}&url=${encodeURIComponent(directUrl)}`;
    setActiveStream({ url: proxiedUrl, title });
  }, [credentials, contentType, channels, navigate]);

  // ── Filter content ──
  const filteredContent = useMemo(() => {
    const query = debouncedSearch.toLowerCase().trim();
    const filterItem = (item: { name: string; category_id: string }) => {
      const matchCat = selectedCategory === 'all' || item.category_id === selectedCategory;
      const matchQuery = !query || item.name.toLowerCase().includes(query);
      return matchCat && matchQuery;
    };

    if (contentType === 'live') return (channels || []).filter(filterItem);
    if (contentType === 'movies') return (movies || []).filter(filterItem);
    return (series || []).filter(filterItem);
  }, [contentType, channels, movies, series, selectedCategory, debouncedSearch]);

  // ── Visible slice ──
  const visibleContent = useMemo(() => {
    return filteredContent.slice(0, visibleCount);
  }, [filteredContent, visibleCount]);

  const hasMore = visibleCount < filteredContent.length;

  // ── Expiry date ──
  const expDate = useMemo(() => {
    if (!userInfo?.exp_date) return null;
    return new Date(parseInt(userInfo.exp_date) * 1000).toLocaleDateString('ar-SA', {
      year: 'numeric', month: 'long', day: 'numeric',
    });
  }, [userInfo]);

  // ── Logout ──
  const handleLogout = () => {
    clearCredentials();
    deleteCredsFromSupabase();
    setPlayerState('setup');
    setCredentials(null);
    setUserInfo(null);
    setChannels([]);
    setMovies([]);
    setSeries([]);
  };

  // ── Setup screen ──
  if (playerState === 'setup' || playerState === 'error') {
    return <SetupScreen onSubmit={verifyAndLoad} loading={verifying} error={setupError} prefilled={prefilledCreds || loadCredentials()} />;
  }

  // ── Active stream ──
  if (activeStream) {
    return (
      <VideoPlayer
        url={activeStream.url}
        title={activeStream.title}
        onClose={() => setActiveStream(null)}
        streamType={contentType === 'live' ? 'live' : contentType === 'series' ? 'series' : 'vod'}
      />
    );
  }

  const tabs: { key: ContentType; label: string; icon: React.ReactNode }[] = [
    { key: 'live', label: 'مباشر', icon: <Tv className="h-4 w-4" /> },
    { key: 'movies', label: 'أفلام', icon: <Film className="h-4 w-4" /> },
    { key: 'series', label: 'مسلسلات', icon: <Clapperboard className="h-4 w-4" /> },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground" dir="rtl">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-card/90 backdrop-blur-sm border-b border-border/50">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
              <Tv className="h-4 w-4 text-primary" />
            </div>
            <div>
              <h1 className="font-bold text-sm">برو فليكس</h1>
              {expDate && <p className="text-xs text-muted-foreground">ينتهي: {expDate}</p>}
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={handleLogout} className="text-destructive hover:text-destructive">
            <LogOut className="h-4 w-4" />
          </Button>
        </div>

        {/* Tabs */}
        <div className="flex border-t border-border/30">
          {tabs.map(t => (
            <button
              key={t.key}
              onClick={() => handleContentTypeChange(t.key)}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-medium transition-colors ${
                contentType === t.key
                  ? 'text-primary border-b-2 border-primary bg-primary/5'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>
      </header>

      {/* Search & Categories */}
      <div className="px-4 py-3 space-y-3">
        <div className="relative">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="ابحث..."
            className="pr-10"
          />
        </div>

        {/* Categories */}
        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
          <button
            onClick={() => setSelectedCategory('all')}
            className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
              selectedCategory === 'all'
                ? 'bg-primary/20 text-primary border border-primary/30'
                : 'bg-muted/30 text-muted-foreground border border-border/30 hover:bg-muted/50'
            }`}
          >
            الكل
          </button>
          {categories.map(cat => (
            <button
              key={cat.category_id}
              onClick={() => setSelectedCategory(cat.category_id)}
              className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${
                selectedCategory === cat.category_id
                  ? 'bg-primary/20 text-primary border border-primary/30'
                  : 'bg-muted/30 text-muted-foreground border border-border/30 hover:bg-muted/50'
              }`}
            >
              {cat.category_name}
            </button>
          ))}
        </div>

        <p className="text-xs text-muted-foreground">
          {visibleContent.length} من {filteredContent.length.toLocaleString()} نتيجة
        </p>
      </div>

      {/* Content Grid */}
      <div className="px-4 pb-8">
        {loading ? (
          <ContentSkeleton />
        ) : filteredContent.length === 0 ? (
          <div className="text-center py-20">
            <p className="text-muted-foreground">لا توجد نتائج</p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3">
              {(visibleContent as (Channel | VodStream | Series)[]).map(item => {
                const id = 'stream_id' in item ? item.stream_id : (item as Series).series_id;
                const image = 'stream_icon' in item ? (item as Channel | VodStream).stream_icon : (item as Series).cover;
                const rating = 'rating' in item ? (item as VodStream | Series).rating : undefined;
                const extension = 'container_extension' in item ? (item as VodStream).container_extension : undefined;
                return (
                  <ContentCard
                    key={id}
                    image={image}
                    title={item.name}
                    subtitle={rating ? `⭐ ${rating}` : undefined}
                    onClick={() => handlePlay(id, item.name, extension)}
                  />
                );
              })}
            </div>

            {hasMore && (
              <div className="flex justify-center mt-6">
                <Button
                  variant="outline"
                  onClick={() => setVisibleCount(prev => prev + PAGE_SIZE)}
                  className="gap-2"
                >
                  <ChevronDown className="h-4 w-4" />
                  تحميل المزيد ({filteredContent.length - visibleCount} متبقي)
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
