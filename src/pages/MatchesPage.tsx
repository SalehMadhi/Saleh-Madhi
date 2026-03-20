import React, { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, RefreshCw, ArrowRight, Trophy, ChevronDown } from 'lucide-react';
import logoIcon from '@/assets/logo-icon-transparent.png';
import MatchDetailsModal, { type MatchForModal } from '@/components/matches/MatchDetailsModal';
import { LeagueBanner, MatchCountdown, EndOfPageCard } from '@/components/matches/MatchesUpsell';
import { supabase } from '@/integrations/supabase/client';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const ANON_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export interface AdSettings {
  ads_enabled: boolean;
  countdown_enabled: boolean;
  league_banner_enabled: boolean;
  end_card_enabled: boolean;
  promo_title: string;
  promo_subtitle: string;
  cta_text: string;
  cta_link: string;
  countdown_cta_text: string;
  end_card_title: string;
  end_card_subtitle: string;
  end_card_cta: string;
  ticker_promo_text: string;
  price_display: string;
}

interface Team {
  id: number;
  name: string;
  logo: string;
}

interface Match {
  fixture: {
    id: number;
    date: string;
    status: { short: string; elapsed: number | null };
    venue?: { name: string };
  };
  league: { id: number; name: string; logo: string; round: string; season?: number };
  teams: { home: Team; away: Team };
  goals: { home: number | null; away: number | null };
  broadcaster?: string;
  broadcasterLogo?: string;
  commentator?: string;
  streamId?: string;
  streamUrl?: string;
}

interface LeagueGroup {
  leagueId: number;
  leagueName: string;
  leagueLogo: string;
  round: string;
  matches: Match[];
}

/* ── Helpers ── */
function toRiyadhTime(dateStr: string): string {
  return new Date(dateStr).toLocaleTimeString("ar-SA", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Riyadh",
    hour12: true,
  });
}

/** Get current Riyadh date, treating 1:00 AM as the day boundary */
function getRiyadhToday(): Date {
  const now = new Date();
  const riyadhStr = now.toLocaleString("en-US", { timeZone: "Asia/Riyadh" });
  const riyadhNow = new Date(riyadhStr);
  if (riyadhNow.getHours() < 1) {
    riyadhNow.setDate(riyadhNow.getDate() - 1);
  }
  riyadhNow.setHours(0, 0, 0, 0);
  return riyadhNow;
}

function getDateOffset(offset: number): string {
  const d = getRiyadhToday();
  d.setDate(d.getDate() + offset);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const AR_MONTHS = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
];

function getDateLabel(offset: number): string {
  if (offset === 0) return "اليوم";
  if (offset === -1) return "أمس";
  if (offset === 1) return "غداً";
  const d = getRiyadhToday();
  d.setDate(d.getDate() + offset);
  return `${d.getDate()} ${AR_MONTHS[d.getMonth()]}`;
}

const DATE_OFFSETS = [-3, -2, -1, 0, 1, 2, 3];

/* ── Status Badge ── */
const StatusBadge: React.FC<{ match: Match }> = ({ match }) => {
  const { short, elapsed } = match.fixture.status;
  const { home, away } = match.goals;

  if (["1H", "2H", "ET", "P", "HT"].includes(short)) {
    return (
      <div className="text-center min-w-[60px]">
        <div className="inline-block bg-destructive text-destructive-foreground rounded px-1.5 py-0.5 text-[10px] font-bold animate-pulse mb-0.5">
          {short === "HT" ? "استراحة" : `${elapsed}'`}
        </div>
        <div className="text-[15px] font-extrabold text-foreground">{home} - {away}</div>
      </div>
    );
  }

  if (["FT", "AET", "PEN"].includes(short)) {
    return (
      <div className="text-center min-w-[60px]">
        <div className="inline-block bg-muted text-muted-foreground rounded px-1.5 py-0.5 text-[9px] font-semibold mb-0.5">انتهت</div>
        <div className="text-[15px] font-extrabold text-foreground">{home} - {away}</div>
      </div>
    );
  }

  return (
    <div className="text-center min-w-[60px]">
      <div className="text-sm font-bold text-primary">{toRiyadhTime(match.fixture.date)}</div>
    </div>
  );
};

/* ── Match Row ── */
const MatchRow: React.FC<{ match: Match; isEven: boolean; onSelect: (m: Match) => void }> = ({ match, isEven, onSelect }) => (
  <div
    className={`flex items-center gap-1.5 px-2.5 py-2 ${isEven ? 'bg-card' : 'bg-card/60'} border-b border-border/15 last:border-b-0 cursor-pointer hover:bg-primary/5 active:bg-primary/10 transition-colors`}
    onClick={() => onSelect(match)}
  >
    <div className="flex-1 flex items-center justify-end gap-1.5 min-w-0">
      <span className="text-[12px] font-semibold text-foreground truncate text-left">{match.teams.home.name}</span>
      <img src={match.teams.home.logo} alt="" className="w-6 h-6 object-contain shrink-0" onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
    </div>
    <StatusBadge match={match} />
    <div className="flex-1 flex items-center gap-1.5 min-w-0">
      <img src={match.teams.away.logo} alt="" className="w-6 h-6 object-contain shrink-0" onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
      <span className="text-[12px] font-semibold text-foreground truncate">{match.teams.away.name}</span>
    </div>
  </div>
);

/* ── Broadcast Info ── */
const BroadcastInfo: React.FC<{ match: Match }> = ({ match }) => {
  if (!match.broadcaster && !match.commentator) {
    return null;
  }
  return (
    <div className="flex items-center justify-center gap-3 px-2.5 py-1 bg-muted/30 border-b border-border/15 last:border-b-0">
      {match.broadcaster && (
        <div className="flex items-center gap-1">
          {match.broadcasterLogo && (
            <img src={match.broadcasterLogo} alt="" className="h-3.5 object-contain" onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
          )}
          <span className="text-[10px] text-muted-foreground font-medium">{match.broadcaster}</span>
        </div>
      )}
      {match.commentator && (
        <span className="text-[10px] text-muted-foreground">🎙️ {match.commentator}</span>
      )}
    </div>
  );
};

/* ── League Block (Collapsible) ── */
const LeagueBlock: React.FC<{ group: LeagueGroup; onSelectMatch: (m: Match) => void }> = ({ group, onSelectMatch }) => {
  const [open, setOpen] = useState(true);

  return (
    <div className="rounded-xl overflow-hidden border border-border/40 bg-card/80 backdrop-blur-sm shadow-sm">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center gap-2.5 px-3 py-2 bg-gradient-to-l from-primary/10 to-transparent border-b border-border/30 hover:from-primary/15 transition-colors"
      >
        <img src={group.leagueLogo} alt="" className="w-6 h-6 object-contain" onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
        <div className="flex-1 min-w-0 text-right">
          <h3 className="font-display text-[13px] font-bold text-foreground truncate">{group.leagueName}</h3>
          <p className="text-[10px] text-muted-foreground truncate">{group.round}</p>
        </div>
        <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>
      <div
        className={`transition-all duration-300 ease-in-out overflow-hidden ${open ? 'max-h-[2000px] opacity-100' : 'max-h-0 opacity-0'}`}
      >
        {group.matches.map((match, i) => (
          <React.Fragment key={match.fixture.id}>
            <MatchRow match={match} isEven={i % 2 === 0} onSelect={onSelectMatch} />
            <BroadcastInfo match={match} />
          </React.Fragment>
        ))}
      </div>
    </div>
  );
};

/* ── Date Tabs ── */
const DateTabs: React.FC<{ activeOffset: number; onChange: (offset: number) => void }> = ({ activeOffset, onChange }) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;
    const activeBtn = container.querySelector('[data-active="true"]') as HTMLElement;
    if (activeBtn) {
      const scrollLeft = activeBtn.offsetLeft - container.clientWidth / 2 + activeBtn.clientWidth / 2;
      container.scrollTo({ left: scrollLeft, behavior: 'smooth' });
    }
  }, [activeOffset]);

  return (
    <div
      ref={scrollRef}
      className="flex items-center gap-1 overflow-x-auto scrollbar-hide px-3 py-1.5 bg-card/60 border-b border-border/30"
      style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
    >
      {DATE_OFFSETS.map((offset) => {
        const isActive = offset === activeOffset;
        return (
          <button
            key={offset}
            data-active={isActive}
            onClick={() => onChange(offset)}
            className={`shrink-0 px-3 py-1 rounded-full text-[12px] font-display font-semibold transition-all whitespace-nowrap ${
              isActive
                ? 'bg-primary text-primary-foreground shadow-md'
                : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
            }`}
          >
            {getDateLabel(offset)}
          </button>
        );
      })}
    </div>
  );
};

/* ── Rotating Ticker ── */
const RotatingTicker: React.FC<{ lastUpdated: string; onCycleBack: () => void; promoText?: string }> = ({ lastUpdated, onCycleBack, promoText }) => {
  const [showPromo, setShowPromo] = useState(false);

  useEffect(() => {
    const interval = setInterval(() => {
      setShowPromo(prev => {
        if (prev) {
          setTimeout(() => onCycleBack(), 100);
        }
        return !prev;
      });
    }, 3000);
    return () => clearInterval(interval);
  }, [onCycleBack]);

  return (
    <div className="h-5 overflow-hidden relative">
      <div
        className={`absolute inset-x-0 flex items-center justify-center transition-all duration-500 ease-in-out ${
          showPromo ? '-translate-y-full opacity-0' : 'translate-y-0 opacity-100'
        }`}
      >
        <span className="text-[10px] text-muted-foreground/60">آخر تحديث: {lastUpdated}</span>
      </div>
      <div
        className={`absolute inset-x-0 flex items-center justify-center transition-all duration-500 ease-in-out ${
          showPromo ? 'translate-y-0 opacity-100' : 'translate-y-full opacity-0'
        }`}
      >
        <span className="text-[10px] text-muted-foreground/60">{promoText || 'تستطيع مشاهدة جميع المباريات على اشتراك فليكس برو ⚽'}</span>
      </div>
    </div>
  );
};

/* ── Main Page ── */
export default function MatchesPage() {
  const navigate = useNavigate();
  const [groups, setGroups] = useState<LeagueGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [dateOffset, setDateOffset] = useState(0);
  const [selectedMatch, setSelectedMatch] = useState<MatchForModal | null>(null);
  const [adSettings, setAdSettings] = useState<AdSettings | null>(null);

  // Load ad settings once
  useEffect(() => {
    supabase.from('match_ad_settings').select('*').eq('id', 1).single()
      .then(({ data }) => { if (data) setAdSettings(data as any); });
  }, []);

  const handleSelectMatch = useCallback((m: Match) => {
    setSelectedMatch({
      fixtureId: m.fixture.id,
      leagueId: m.league.id,
      season: m.league.season || new Date().getFullYear(),
      homeTeam: m.teams.home,
      awayTeam: m.teams.away,
      homeGoals: m.goals.home,
      awayGoals: m.goals.away,
      status: m.fixture.status.short,
      matchDate: m.fixture.date,
      streamId: m.streamId,
      streamUrl: m.streamUrl,
    });
  }, []);

  const loadMatches = useCallback(async (offset: number, showRefresh = false) => {
    if (showRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const date = getDateOffset(offset);
      const res = await fetch(`${SUPABASE_URL}/functions/v1/football-matches?date=${date}`, {
        headers: { apikey: ANON_KEY },
      });
      const data = await res.json();
      if (data.groups) {
        const nextGroups = data.groups as LeagueGroup[];
        const streamIds = Array.from(
          new Set(
            nextGroups
              .flatMap((group) => group.matches)
              .map((match) => match.streamId)
              .filter((value): value is string => Boolean(value))
          )
        );

        let streamUrlMap = new Map<string, string>();

        if (streamIds.length > 0) {
          const { data: streams } = await supabase
            .from('streams')
            .select('id, stream_url')
            .in('id', streamIds);

          streamUrlMap = new Map((streams || []).map((stream) => [stream.id, stream.stream_url]));
        }

        setGroups(
          nextGroups.map((group) => ({
            ...group,
            matches: group.matches.map((match) => ({
              ...match,
              streamUrl: match.streamId ? streamUrlMap.get(match.streamId) : undefined,
            })),
          }))
        );
      } else setGroups([]);
      setLastUpdated(new Date().toLocaleTimeString("ar-SA", { timeZone: "Asia/Riyadh", hour12: true }));
    } catch (e) {
      console.error("Failed to load matches:", e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadMatches(dateOffset);
  }, [dateOffset, loadMatches]);

  const handleTickerCycle = useCallback(() => {
    if (dateOffset === 0) {
      loadMatches(0, true);
    }
  }, [dateOffset, loadMatches]);

  return (
    <div className="min-h-screen bg-background" dir="rtl">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-card/80 backdrop-blur-xl border-b border-border/50">
        <div className="max-w-2xl mx-auto flex items-center gap-2 px-3 py-2">
          <button
            onClick={() => navigate('/')}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-foreground/80 hover:bg-muted transition-colors"
          >
            <ArrowRight className="h-4 w-4" />
          </button>
          <Trophy className="h-4 w-4 text-primary" />
          <div className="flex-1">
            <h1 className="font-display text-sm font-bold text-foreground">مباريات اليوم</h1>
          </div>
          <button
            onClick={() => loadMatches(dateOffset, true)}
            disabled={refreshing}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <div className="max-w-2xl mx-auto">
          <DateTabs activeOffset={dateOffset} onChange={setDateOffset} />
        </div>

        {lastUpdated && (
          <div className="max-w-2xl mx-auto">
            <RotatingTicker lastUpdated={lastUpdated} onCycleBack={handleTickerCycle} promoText={adSettings?.ticker_promo_text} />
          </div>
        )}
      </header>

      {/* Content */}
      <main className="max-w-2xl mx-auto px-3 py-3 space-y-3 pb-20">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-16 gap-2">
            <Loader2 className="h-7 w-7 animate-spin text-primary" />
            <p className="text-xs text-muted-foreground">جاري تحميل المباريات...</p>
          </div>
        ) : groups.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 gap-2 text-center">
            <Trophy className="h-10 w-10 text-muted-foreground/30" />
            <h2 className="font-display text-base font-bold text-foreground">لا توجد مباريات</h2>
            <p className="text-xs text-muted-foreground">لا توجد مباريات في هذا اليوم</p>
          </div>
        ) : (
          <>
            {/* MatchCountdown — أقرب مباراة قادمة */}
            {(adSettings?.ads_enabled !== false && adSettings?.countdown_enabled !== false) && (() => {
              const allUpcoming = groups.flatMap(g => g.matches)
                .filter(m => ["NS", "TBD", ""].includes(m.fixture.status.short));
              
              // If admin selected a specific match, use it; otherwise auto-detect nearest within 2h
              const countdownFixtureId = (adSettings as any)?.countdown_fixture_id;
              let nextMatch = countdownFixtureId
                ? allUpcoming.find(m => m.fixture.id === countdownFixtureId)
                : null;
              
              if (!nextMatch) {
                // Auto mode: nearest match within 2 hours
                const sorted = allUpcoming.sort((a, b) => new Date(a.fixture.date).getTime() - new Date(b.fixture.date).getTime());
                const autoMatch = sorted[0];
                if (autoMatch && !countdownFixtureId) {
                  const diffMs = new Date(autoMatch.fixture.date).getTime() - Date.now();
                  if (diffMs > 0 && diffMs <= 2 * 60 * 60 * 1000) {
                    nextMatch = autoMatch;
                  }
                }
              }
              
              if (!nextMatch) return null;
              const matchDate = new Date(nextMatch.fixture.date);
              const diffMs = matchDate.getTime() - Date.now();
              if (diffMs <= 0) return null;
              
              const riyadhTime = matchDate.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Riyadh' });
              return (
                <MatchCountdown
                  match={{
                    homeTeam: nextMatch.teams.home.name,
                    awayTeam: nextMatch.teams.away.name,
                    homeLogo: nextMatch.teams.home.logo,
                    awayLogo: nextMatch.teams.away.logo,
                    time: riyadhTime,
                    league: nextMatch.league.name,
                  }}
                  ctaText={adSettings?.countdown_cta_text}
                  ctaLink={adSettings?.cta_link}
                />
              );
            })()}

            {/* League blocks + LeagueBanner every 3rd */}
            {groups.map((group, index) => (
              <React.Fragment key={group.leagueId}>
                <LeagueBlock group={group} onSelectMatch={handleSelectMatch} />
                {(index + 1) % 3 === 0 && adSettings?.ads_enabled !== false && adSettings?.league_banner_enabled !== false && (
                  <LeagueBanner adSettings={adSettings} />
                )}
              </React.Fragment>
            ))}

            {/* EndOfPageCard — بعد آخر دورية */}
            {adSettings?.ads_enabled !== false && adSettings?.end_card_enabled !== false && (
              <EndOfPageCard adSettings={adSettings} />
            )}
          </>
        )}
      </main>

      {/* Footer */}
      <div className="fixed bottom-0 inset-x-0 bg-gradient-to-t from-background via-background to-transparent pt-6 pb-3 pointer-events-none">
        <div className="flex items-center justify-center gap-2 opacity-40">
          <img src={logoIcon} alt="" className="h-4 w-4" />
          <span className="font-display text-[9px] text-muted-foreground">فليكس برو — متجر سوبريم</span>
        </div>
      </div>

      {/* Match Details Modal */}
      {selectedMatch && (
        <MatchDetailsModal match={selectedMatch} onClose={() => setSelectedMatch(null)} />
      )}
    </div>
  );
}
