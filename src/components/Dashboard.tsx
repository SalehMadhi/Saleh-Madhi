import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { fetchCategories, fetchStreams, fetchSeriesInfo, buildStreamUrl } from '@/lib/xtream';
import VideoPlayer from './VideoPlayer';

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

const FALLBACK_IMG = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="200" height="280" fill="%231A1D23"><rect width="200" height="280"/><text x="100" y="140" text-anchor="middle" fill="%23888B94" font-size="14" font-family="sans-serif">لا صورة</text></svg>';

const Dashboard: React.FC = () => {
  const { credentials, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<TabType>('live');
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [streams, setStreams] = useState<StreamItem[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [loadingStreams, setLoadingStreams] = useState(false);
  const [playerUrl, setPlayerUrl] = useState<string | null>(null);
  const [playerTitle, setPlayerTitle] = useState('');
  const [seriesInfo, setSeriesInfo] = useState<any>(null);
  const [selectedSeries, setSelectedSeries] = useState<StreamItem | null>(null);

  useEffect(() => {
    if (!credentials) return;
    setLoadingCategories(true);
    setSelectedCategory(null);
    setStreams([]);
    setSeriesInfo(null);
    setSelectedSeries(null);
    fetchCategories(credentials, activeTab)
      .then(setCategories)
      .catch(() => setCategories([]))
      .finally(() => setLoadingCategories(false));
  }, [activeTab, credentials]);

  useEffect(() => {
    if (!credentials || !selectedCategory) return;
    setLoadingStreams(true);
    setSeriesInfo(null);
    setSelectedSeries(null);
    fetchStreams(credentials, activeTab, selectedCategory)
      .then(setStreams)
      .catch(() => setStreams([]))
      .finally(() => setLoadingStreams(false));
  }, [selectedCategory, credentials, activeTab]);

  const handleStreamClick = (item: StreamItem) => {
    if (!credentials) return;

    if (activeTab === 'series') {
      setSelectedSeries(item);
      setLoadingStreams(true);
      fetchSeriesInfo(credentials, String(item.series_id))
        .then(setSeriesInfo)
        .catch(() => setSeriesInfo(null))
        .finally(() => setLoadingStreams(false));
      return;
    }

    const id = String(item.stream_id);
    const url = buildStreamUrl(credentials, activeTab, id, item.container_extension);
    setPlayerUrl(url);
    setPlayerTitle(item.name);
  };

  const handleEpisodeClick = (episode: any) => {
    if (!credentials) return;
    const url = buildStreamUrl(credentials, 'series', String(episode.id), episode.container_extension);
    setPlayerUrl(url);
    setPlayerTitle(episode.title || episode.id);
  };

  const tabs: { key: TabType; label: string }[] = [
    { key: 'live', label: 'القنوات المباشرة' },
    { key: 'vod', label: 'الأفلام' },
    { key: 'series', label: 'المسلسلات' },
  ];

  if (playerUrl) {
    return <VideoPlayer url={playerUrl} title={playerTitle} onClose={() => setPlayerUrl(null)} />;
  }

  return (
    <div className="min-h-screen bg-background flex" dir="rtl">
      {/* Sidebar */}
      <aside className="w-64 min-h-screen bg-card border-l border-border flex flex-col shrink-0">
        <div className="p-6 border-b border-border">
          <h1 className="font-display text-2xl font-bold text-foreground">SUPREME</h1>
          <p className="font-body text-sm text-muted-foreground">متجر سوبريم</p>
        </div>

        <nav className="flex-1 p-4 space-y-1">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`w-full text-right px-4 py-3 rounded-md font-display text-sm transition-all ${
                activeTab === tab.key
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-surface-hover hover:text-foreground'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-border">
          <button
            onClick={logout}
            className="w-full px-4 py-3 rounded-md font-display text-sm text-muted-foreground hover:bg-destructive hover:text-destructive-foreground transition-all"
          >
            تسجيل الخروج
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-h-screen overflow-hidden">
        {/* Category Bar */}
        <div className="border-b border-border bg-card/50 overflow-x-auto">
          <div className="flex gap-2 p-4">
            {loadingCategories ? (
              Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="h-10 w-28 rounded-md bg-muted animate-pulse shrink-0" />
              ))
            ) : (
              categories.map((cat) => (
                <button
                  key={cat.category_id}
                  onClick={() => setSelectedCategory(cat.category_id)}
                  className={`shrink-0 px-4 py-2 rounded-md font-body text-sm transition-all whitespace-nowrap ${
                    selectedCategory === cat.category_id
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-surface text-muted-foreground hover:bg-surface-hover hover:text-foreground'
                  }`}
                >
                  {cat.category_name}
                </button>
              ))
            )}
          </div>
        </div>

        {/* Content Grid */}
        <div className="flex-1 overflow-y-auto p-6">
          {!selectedCategory ? (
            <div className="flex items-center justify-center h-full">
              <p className="text-muted-foreground font-body text-lg">اختر فئة للبدء</p>
            </div>
          ) : seriesInfo && selectedSeries ? (
            <SeriesDetail
              info={seriesInfo}
              title={selectedSeries.name}
              onBack={() => { setSeriesInfo(null); setSelectedSeries(null); }}
              onEpisodeClick={handleEpisodeClick}
            />
          ) : loadingStreams ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
              {Array.from({ length: 12 }).map((_, i) => (
                <div key={i} className="aspect-[2/3] rounded-lg bg-muted animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 animate-fade-in">
              {streams.map((item) => (
                <ContentCard key={item.stream_id || item.series_id} item={item} onClick={() => handleStreamClick(item)} />
              ))}
              {streams.length === 0 && (
                <p className="col-span-full text-center text-muted-foreground font-body py-12">لا يوجد محتوى في هذه الفئة</p>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

const ContentCard: React.FC<{ item: StreamItem; onClick: () => void }> = ({ item, onClick }) => {
  const [imgError, setImgError] = useState(false);
  const imgSrc = (!imgError && (item.stream_icon || item.cover)) || FALLBACK_IMG;

  return (
    <button
      onClick={onClick}
      className="group relative aspect-[2/3] rounded-lg overflow-hidden bg-surface border border-border hover:border-primary/50 transition-all duration-300"
    >
      <img
        src={imgSrc}
        alt={item.name}
        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
        onError={() => setImgError(true)}
        loading="lazy"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
      <div className="absolute bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-background/90 to-transparent">
        <p className="font-body text-sm text-foreground truncate">{item.name}</p>
      </div>
      {/* Play glyph on hover */}
      <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300">
        <div className="w-12 h-12 rounded-full bg-primary/90 flex items-center justify-center">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" className="text-primary-foreground mr-[-2px]">
            <path d="M4 2L14 8L4 14V2Z" />
          </svg>
        </div>
      </div>
    </button>
  );
};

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

      <h2 className="font-display text-2xl font-bold text-foreground mb-6">{title}</h2>

      {seasons.length > 1 && (
        <div className="flex gap-2 mb-6 overflow-x-auto">
          {seasons.map((s) => (
            <button
              key={s}
              onClick={() => setActiveSeason(s)}
              className={`shrink-0 px-4 py-2 rounded-md font-body text-sm transition-all ${
                activeSeason === s
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-surface text-muted-foreground hover:bg-surface-hover'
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
            className="w-full flex items-center gap-4 p-4 rounded-lg bg-surface border border-border hover:border-primary/50 transition-all text-right"
          >
            <div className="w-10 h-10 rounded-full bg-card flex items-center justify-center shrink-0">
              <span className="font-display text-sm text-muted-foreground">{ep.episode_num || idx + 1}</span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-body text-sm text-foreground truncate">{ep.title || `الحلقة ${ep.episode_num || idx + 1}`}</p>
              {ep.info?.duration && (
                <p className="font-body text-xs text-muted-foreground">{ep.info.duration}</p>
              )}
            </div>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" className="text-primary shrink-0">
              <path d="M4 2L14 8L4 14V2Z" />
            </svg>
          </button>
        ))}
      </div>
    </div>
  );
};

export default Dashboard;
