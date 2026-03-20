import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { X, Loader2, Tv } from 'lucide-react';
import { MatchPromo } from '@/components/matches/MatchesUpsell';
import { useCustomer } from '@/contexts/CustomerContext';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const ANON_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

/* ── Types ── */
interface MatchEvent {
  time: { elapsed: number; extra?: number };
  team: { id: number; name: string; logo: string };
  player: { id: number; name: string };
  assist?: { id: number | null; name: string | null };
  type: string;
  detail: string;
  comments?: string;
}

interface Player {
  id: number;
  name: string;
  number: number;
  pos: string;
}

interface LineupTeam {
  team: { id: number; name: string; logo: string };
  formation: string;
  startXI: { player: Player }[];
  substitutes: { player: Player }[];
  coach: { name: string; photo: string };
}

interface StandingRow {
  rank: number;
  team: { id: number; name: string; logo: string };
  points: number;
  goalsDiff: number;
  all: { played: number; win: number; draw: number; lose: number };
}

export interface MatchForModal {
  fixtureId: number;
  leagueId: number;
  season: number;
  homeTeam: { id: number; name: string; logo: string };
  awayTeam: { id: number; name: string; logo: string };
  homeGoals: number | null;
  awayGoals: number | null;
  status: string;
  matchDate?: string;
  streamId?: string;
}

interface Props {
  match: MatchForModal;
  onClose: () => void;
}

/* ── Helpers ── */
function eventIcon(type: string, detail: string) {
  if (type === 'Goal') return detail === 'Own Goal' ? '⚽🔴' : '⚽';
  if (type === 'Card' && detail.includes('Yellow')) return '🟨';
  if (type === 'Card' && detail.includes('Red')) return '🟥';
  if (type === 'subst') return '🔄';
  return '•';
}

/* ── Countdown Timer ── */
const CountdownTimer: React.FC<{ matchDate: string }> = ({ matchDate }) => {
  const [remaining, setRemaining] = useState<{ h: number; m: number; s: number } | null>(null);

  useEffect(() => {
    const calc = () => {
      const diff = new Date(matchDate).getTime() - Date.now();
      if (diff <= 0 || diff > 24 * 60 * 60 * 1000) return null;
      const h = Math.floor(diff / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      return { h, m, s };
    };
    setRemaining(calc());
    const interval = setInterval(() => setRemaining(calc()), 1000);
    return () => clearInterval(interval);
  }, [matchDate]);

  if (!remaining) return null;

  const pad = (n: number) => String(n).padStart(2, '0');

  return (
    <div className="mt-1.5 flex items-center justify-center gap-1" dir="ltr">
      <div className="bg-primary/10 rounded px-1.5 py-0.5 text-[11px] font-mono font-bold text-primary">
        {pad(remaining.h)}
      </div>
      <span className="text-[10px] text-primary font-bold">:</span>
      <div className="bg-primary/10 rounded px-1.5 py-0.5 text-[11px] font-mono font-bold text-primary">
        {pad(remaining.m)}
      </div>
      <span className="text-[10px] text-primary font-bold">:</span>
      <div className="bg-primary/10 rounded px-1.5 py-0.5 text-[11px] font-mono font-bold text-primary">
        {pad(remaining.s)}
      </div>
    </div>
  );
};

/* ── Stream Watch Button - visible to all, login required to watch ── */
const StreamWatchButton: React.FC<{ streamId: string; isLoggedIn: boolean }> = ({ streamId, isLoggedIn }) => {
  const [opening, setOpening] = useState(false);

  const handleClick = async () => {
    if (!isLoggedIn) {
      window.location.href = '/my-account';
      return;
    }

    const playerWindow = window.open('', '_blank');

    if (!playerWindow) {
      return;
    }

    playerWindow.document.write(`
      <html lang="ar" dir="rtl">
        <head>
          <title>جاري فتح البث...</title>
          <style>
            body {
              margin: 0;
              min-height: 100vh;
              display: flex;
              align-items: center;
              justify-content: center;
              background: #09090b;
              color: #fafafa;
              font-family: system-ui, sans-serif;
            }
          </style>
        </head>
        <body>جاري فتح البث...</body>
      </html>
    `);
    playerWindow.document.close();

    try {
      setOpening(true);
      const { data } = await supabase
        .from('streams')
        .select('stream_url')
        .eq('id', streamId)
        .maybeSingle();

      if (data?.stream_url) {
        playerWindow.location.href = `/player.html?url=${encodeURIComponent(data.stream_url)}&type=live`;
        return;
      }

      playerWindow.close();
    } finally {
      setOpening(false);
    }
  };

  return (
    <div className="px-4 py-2">
      <button
        onClick={handleClick}
        disabled={opening}
        className="w-full flex items-center justify-center gap-2 bg-primary text-primary-foreground rounded-xl py-3 font-bold text-sm hover:bg-primary/90 transition-colors disabled:opacity-50"
      >
        {opening ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Tv className="h-4 w-4" />
        )}
        {isLoggedIn ? 'شاهد المباراة مباشرة' : 'سجّل دخول لمشاهدة المباراة'}
      </button>
    </div>
  );
};

function statusLabel(short: string) {
  if (short === 'HT') return 'استراحة';
  if (['FT', 'AET', 'PEN'].includes(short)) return 'انتهت';
  if (['1H', '2H', 'ET', 'P'].includes(short)) return 'مباشر';
  return short;
}

/* ── Tab Button ── */
const TabBtn: React.FC<{
  label: string; active: boolean; onClick: () => void; icon: string;
}> = ({ label, active, onClick, icon }) => (
  <button
    onClick={onClick}
    className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-semibold transition-colors border-b-2 ${
      active
        ? 'border-primary text-primary'
        : 'border-transparent text-muted-foreground hover:text-foreground'
    }`}
  >
    <span>{icon}</span>
    <span>{label}</span>
  </button>
);

/* ── Events Tab - Two columns under each team ── */
const EventsTab: React.FC<{ events: MatchEvent[]; homeId: number }> = ({ events, homeId }) => {
  const goals = events.filter(e => e.type === 'Goal');
  const cards = events.filter(e => e.type === 'Card');

  const EventItem = ({ ev, isHome }: { ev: MatchEvent; isHome: boolean }) => {
    const icon = eventIcon(ev.type, ev.detail);
    const timeText = `${ev.time.elapsed}${ev.time.extra ? `+${ev.time.extra}` : ''}'`;

    return (
      <div className={`flex items-center gap-1.5 py-1.5 ${isHome ? 'flex-row-reverse text-right' : 'flex-row text-left'}`}>
        <span className="text-[10px] text-muted-foreground w-10 text-center shrink-0">{timeText}</span>
        <span className="text-sm shrink-0">{icon}</span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-foreground truncate">{ev.player.name}</p>
          {ev.assist?.name && (
            <p className="text-[10px] text-muted-foreground truncate">↳ {ev.assist.name}</p>
          )}
        </div>
      </div>
    );
  };

  const renderSection = (title: string, sectionEvents: MatchEvent[]) => {
    if (sectionEvents.length === 0) return null;
    const homeEvents = sectionEvents.filter(e => e.team.id === homeId);
    const awayEvents = sectionEvents.filter(e => e.team.id !== homeId);

    return (
      <div>
        <h4 className="text-[11px] font-bold text-primary mb-2 text-center">{title}</h4>
        <div className="bg-card/60 rounded-lg border border-border/30 overflow-hidden">
          <div className="grid grid-cols-2 divide-x divide-border/30" dir="rtl">
            {/* Home team column (right side in RTL) */}
            <div className="p-2 space-y-0.5">
              {homeEvents.length > 0 ? (
                homeEvents.map((ev, i) => <EventItem key={`h${i}`} ev={ev} isHome={true} />)
              ) : (
                <div className="py-2" />
              )}
            </div>
            {/* Away team column (left side in RTL) */}
            <div className="p-2 space-y-0.5">
              {awayEvents.length > 0 ? (
                awayEvents.map((ev, i) => <EventItem key={`a${i}`} ev={ev} isHome={false} />)
              ) : (
                <div className="py-2" />
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  if (events.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-10 gap-2">
        <span className="text-2xl">⚽</span>
        <p className="text-xs text-muted-foreground">لا توجد أحداث حتى الآن</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {renderSection('الأهداف', goals)}
      {renderSection('البطاقات', cards)}
    </div>
  );
};

/* ── Lineup Tab ── */
const LineupTab: React.FC<{ lineups: LineupTeam[] }> = ({ lineups }) => {
  if (lineups.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-10 gap-2">
        <span className="text-2xl">📋</span>
        <p className="text-xs text-muted-foreground">التشكيلة غير متاحة بعد</p>
      </div>
    );
  }

  const TeamLineup = ({ team }: { team: LineupTeam }) => (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <img src={team.team.logo} alt="" className="w-5 h-5 object-contain" />
        <span className="text-xs font-bold text-foreground">{team.team.name}</span>
        <span className="text-[10px] text-muted-foreground">تشكيلة: {team.formation}</span>
      </div>

      <div>
        <h5 className="text-[10px] font-semibold text-primary mb-1.5">الأساسيون</h5>
        <div className="grid grid-cols-2 gap-1">
          {team.startXI.map(({ player }) => (
            <div key={player.id} className="flex items-center gap-1.5 bg-card/60 rounded px-2 py-1 border border-border/20">
              <span className="text-[10px] font-bold text-primary w-5 text-center">{player.number}</span>
              <span className="text-[11px] text-foreground truncate">{player.name}</span>
            </div>
          ))}
        </div>
      </div>

      <div>
        <h5 className="text-[10px] font-semibold text-muted-foreground mb-1.5">الاحتياطيون</h5>
        <div className="grid grid-cols-2 gap-1">
          {team.substitutes.map(({ player }) => (
            <div key={player.id} className="flex items-center gap-1.5 bg-muted/30 rounded px-2 py-1">
              <span className="text-[10px] text-muted-foreground w-5 text-center">{player.number}</span>
              <span className="text-[11px] text-muted-foreground truncate">{player.name}</span>
            </div>
          ))}
        </div>
      </div>

      {team.coach && (
        <div className="flex items-center gap-2 bg-muted/20 rounded-lg px-2 py-1.5">
          {team.coach.photo && (
            <img src={team.coach.photo} alt="" className="w-7 h-7 rounded-full object-cover" />
          )}
          <div>
            <p className="text-[9px] text-muted-foreground">المدرب</p>
            <p className="text-[11px] font-semibold text-foreground">{team.coach.name}</p>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      {lineups.map((team, i) => (
        <TeamLineup key={i} team={team} />
      ))}
    </div>
  );
};

/* ── Standings Tab ── */
const StandingsTab: React.FC<{
  standings: StandingRow[]; homeId: number; awayId: number;
}> = ({ standings, homeId, awayId }) => {
  if (standings.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-10 gap-2">
        <span className="text-2xl">📊</span>
        <p className="text-xs text-muted-foreground">الترتيب غير متاح</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto -mx-3">
      <table className="w-full text-[10px]">
        <thead>
          <tr className="border-b border-border/30">
            {['#', 'الفريق', 'لع', 'ف', 'ت', 'خ', 'نق'].map(h => (
              <th key={h} className="py-1.5 px-1 text-muted-foreground font-semibold text-center first:text-right">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {standings.map(row => {
            const isHighlight = row.team.id === homeId || row.team.id === awayId;
            return (
              <tr
                key={row.rank}
                className={`border-b border-border/10 ${isHighlight ? 'bg-primary/10 font-bold' : ''}`}
              >
                <td className="py-1 px-1 text-center text-muted-foreground">{row.rank}</td>
                <td className="py-1 px-1">
                  <div className="flex items-center gap-1">
                    <img src={row.team.logo} alt="" className="w-3.5 h-3.5 object-contain" />
                    <span className="text-foreground truncate max-w-[100px]">{row.team.name}</span>
                  </div>
                </td>
                <td className="py-1 px-1 text-center text-muted-foreground">{row.all.played}</td>
                <td className="py-1 px-1 text-center text-muted-foreground">{row.all.win}</td>
                <td className="py-1 px-1 text-center text-muted-foreground">{row.all.draw}</td>
                <td className="py-1 px-1 text-center text-muted-foreground">{row.all.lose}</td>
                <td className="py-1 px-1 text-center font-bold text-foreground">{row.points}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

/* ── Main Modal ── */
export default function MatchDetailsModal({ match, onClose }: Props) {
  const [activeTab, setActiveTab] = useState<'events' | 'lineup' | 'standings'>('events');
  const [events, setEvents] = useState<MatchEvent[]>([]);
  const [lineups, setLineups] = useState<LineupTeam[]>([]);
  const [standings, setStandings] = useState<StandingRow[]>([]);
  const [loading, setLoading] = useState(true);
  const { isLoggedIn } = useCustomer();

  const fetchDetails = useCallback(async (showLoader = true) => {
    if (showLoader) setLoading(true);
    try {
      const params = new URLSearchParams({
        action: 'match_details',
        fixture_id: String(match.fixtureId),
        league_id: String(match.leagueId),
        season: String(match.season),
      });
      const res = await fetch(`${SUPABASE_URL}/functions/v1/football-matches?${params}`, {
        headers: { apikey: ANON_KEY },
      });
      const data = await res.json();
      setEvents(data.events || []);
      setLineups(data.lineups || []);
      setStandings(data.standings || []);
    } catch (e) {
      console.error('Failed to load match details:', e);
    } finally {
      setLoading(false);
    }
  }, [match.fixtureId, match.leagueId, match.season]);

  useEffect(() => {
    fetchDetails(true);
  }, [fetchDetails]);

  // Auto-refresh every 30s for live matches
  const isLive = ['1H', '2H', 'ET', 'P', 'HT'].includes(match.status);
  useEffect(() => {
    if (!isLive) return;
    const interval = setInterval(() => fetchDetails(false), 30000);
    return () => clearInterval(interval);
  }, [isLive, fetchDetails]);

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, []);

  const tabs = [
    { key: 'events' as const, label: 'الأحداث', icon: '⚡' },
    { key: 'lineup' as const, label: 'التشكيلة', icon: '👥' },
    { key: 'standings' as const, label: 'الترتيب', icon: '📊' },
  ];

  return (
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        onClick={e => e.stopPropagation()}
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-border/30 bg-gradient-to-b from-card to-background shadow-2xl animate-in slide-in-from-bottom-4 duration-300"
        dir="rtl"
      >
        {/* Header */}
        <div className="relative bg-gradient-to-l from-primary/20 to-primary/5 px-5 py-5">
          <button
            onClick={onClose}
            className="absolute top-3 left-3 w-8 h-8 rounded-full bg-background/20 hover:bg-background/40 flex items-center justify-center text-foreground/80 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="flex items-center justify-between gap-4">
            {/* Home */}
            <div className="flex-1 text-center">
              <img
                src={match.homeTeam.logo}
                alt={match.homeTeam.name}
                className="w-14 h-14 mx-auto object-contain drop-shadow-md"
                onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }}
              />
              <p className="text-xs font-bold text-foreground mt-1.5 truncate">{match.homeTeam.name}</p>
            </div>

            {/* Score / VS + Countdown */}
            <div className="text-center">
              {match.homeGoals !== null ? (
                <div className="text-3xl font-black text-foreground tracking-wider">
                  {match.homeGoals} - {match.awayGoals}
                </div>
              ) : (
                <div className="text-xl font-bold text-muted-foreground">VS</div>
              )}
              {match.status === 'NS' && match.matchDate && (
                <CountdownTimer matchDate={match.matchDate} />
              )}
              <div className="mt-1.5 text-[10px] text-muted-foreground bg-muted/30 rounded-full px-2.5 py-0.5 inline-block">
                {statusLabel(match.status)}
              </div>
            </div>

            {/* Away */}
            <div className="flex-1 text-center">
              <img
                src={match.awayTeam.logo}
                alt={match.awayTeam.name}
                className="w-14 h-14 mx-auto object-contain drop-shadow-md"
                onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }}
              />
              <p className="text-xs font-bold text-foreground mt-1.5 truncate">{match.awayTeam.name}</p>
            </div>
          </div>
        </div>

        {/* Promo Banner */}
        <MatchPromo leagueId={match.leagueId} homeTeam={match.homeTeam.name} awayTeam={match.awayTeam.name} status={match.status} />

        {/* Watch Match Button - visible to everyone, login required */}
        {match.streamId && (
          <StreamWatchButton
            streamId={match.streamId}
            isLoggedIn={isLoggedIn}
          />
        )}

        {/* Tabs */}
        <div className="flex border-b border-border/30 px-3">
          {tabs.map(tab => (
            <TabBtn
              key={tab.key}
              label={tab.label}
              icon={tab.icon}
              active={activeTab === tab.key}
              onClick={() => setActiveTab(tab.key)}
            />
          ))}
        </div>

        {/* Content */}
        <div className="p-4 min-h-[200px]">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-10 gap-2">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
              <p className="text-xs text-muted-foreground">جاري التحميل...</p>
            </div>
          ) : (
            <>
              {activeTab === 'events' && <EventsTab events={events} homeId={match.homeTeam.id} />}
              {activeTab === 'lineup' && <LineupTab lineups={lineups} />}
              {activeTab === 'standings' && (
                <StandingsTab standings={standings} homeId={match.homeTeam.id} awayId={match.awayTeam.id} />
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
