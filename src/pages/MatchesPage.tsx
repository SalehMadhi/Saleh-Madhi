import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, RefreshCw, ArrowRight, Trophy } from 'lucide-react';
import logoIcon from '@/assets/logo-icon-transparent.png';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const ANON_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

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
  league: { id: number; name: string; logo: string; round: string };
  teams: { home: Team; away: Team };
  goals: { home: number | null; away: number | null };
  broadcaster?: string;
  broadcasterLogo?: string;
  commentator?: string;
}

interface LeagueGroup {
  leagueId: number;
  leagueName: string;
  leagueLogo: string;
  round: string;
  matches: Match[];
}

function toRiyadhTime(dateStr: string): string {
  return new Date(dateStr).toLocaleTimeString("ar-SA", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Riyadh",
    hour12: false,
  });
}

/* ── Status Badge ── */
const StatusBadge: React.FC<{ match: Match }> = ({ match }) => {
  const { short, elapsed } = match.fixture.status;
  const { home, away } = match.goals;

  // Live
  if (["1H", "2H", "ET", "P", "HT"].includes(short)) {
    return (
      <div className="text-center min-w-[72px]">
        <div className="inline-block bg-destructive text-destructive-foreground rounded-md px-2 py-0.5 text-[11px] font-bold animate-pulse mb-1">
          {short === "HT" ? "استراحة" : `${elapsed}'`}
        </div>
        <div className="text-lg font-extrabold text-foreground">{home} - {away}</div>
      </div>
    );
  }

  // Finished
  if (["FT", "AET", "PEN"].includes(short)) {
    return (
      <div className="text-center min-w-[72px]">
        <div className="inline-block bg-muted text-muted-foreground rounded-md px-2 py-0.5 text-[10px] font-semibold mb-1">انتهت</div>
        <div className="text-lg font-extrabold text-foreground">{home} - {away}</div>
      </div>
    );
  }

  // Not started
  return (
    <div className="text-center min-w-[72px]">
      <div className="text-base font-bold text-primary">{toRiyadhTime(match.fixture.date)}</div>
      <div className="text-[10px] text-muted-foreground">بتوقيت الرياض</div>
    </div>
  );
};

/* ── Match Row ── */
const MatchRow: React.FC<{ match: Match; isEven: boolean }> = ({ match, isEven }) => (
  <div className={`flex items-center gap-2 px-3 py-3 ${isEven ? 'bg-card' : 'bg-card/60'} border-b border-border/20 last:border-b-0`}>
    {/* Home team */}
    <div className="flex-1 flex items-center justify-end gap-2 min-w-0">
      <span className="text-[13px] font-semibold text-foreground truncate text-left">{match.teams.home.name}</span>
      <img
        src={match.teams.home.logo}
        alt=""
        className="w-7 h-7 object-contain shrink-0"
        onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
      />
    </div>

    {/* Score / Time */}
    <StatusBadge match={match} />

    {/* Away team */}
    <div className="flex-1 flex items-center gap-2 min-w-0">
      <img
        src={match.teams.away.logo}
        alt=""
        className="w-7 h-7 object-contain shrink-0"
        onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
      />
      <span className="text-[13px] font-semibold text-foreground truncate">{match.teams.away.name}</span>
    </div>
  </div>
);

/* ── Broadcast Info ── */
const BroadcastInfo: React.FC<{ match: Match }> = ({ match }) => {
  if (!match.broadcaster && !match.commentator) return null;
  return (
    <div className="flex items-center justify-center gap-4 px-3 py-1.5 bg-muted/30 border-b border-border/20 last:border-b-0">
      {match.broadcaster && (
        <div className="flex items-center gap-1.5">
          {match.broadcasterLogo && (
            <img src={match.broadcasterLogo} alt="" className="h-4 object-contain" onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
          )}
          <span className="text-[11px] text-muted-foreground font-medium">{match.broadcaster}</span>
        </div>
      )}
      {match.commentator && (
        <span className="text-[11px] text-muted-foreground">🎙️ {match.commentator}</span>
      )}
    </div>
  );
};

/* ── League Block ── */
const LeagueBlock: React.FC<{ group: LeagueGroup }> = ({ group }) => (
  <div className="rounded-2xl overflow-hidden border border-border/50 bg-card/80 backdrop-blur-sm shadow-sm">
    {/* League header */}
    <div className="flex items-center gap-3 px-4 py-3 bg-gradient-to-l from-primary/10 to-transparent border-b border-border/30">
      <img
        src={group.leagueLogo}
        alt=""
        className="w-7 h-7 object-contain"
        onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
      />
      <div className="flex-1 min-w-0">
        <h3 className="font-display text-sm font-bold text-foreground truncate">{group.leagueName}</h3>
        <p className="text-[11px] text-muted-foreground truncate">{group.round}</p>
      </div>
    </div>

    {/* Matches */}
    {group.matches.map((match, i) => (
      <React.Fragment key={match.fixture.id}>
        <MatchRow match={match} isEven={i % 2 === 0} />
        <BroadcastInfo match={match} />
      </React.Fragment>
    ))}
  </div>
);

/* ── Main Page ── */
export default function MatchesPage() {
  const navigate = useNavigate();
  const [groups, setGroups] = useState<LeagueGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const loadMatches = useCallback(async (showRefresh = false) => {
    if (showRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/football-matches`, {
        headers: { apikey: ANON_KEY },
      });
      const data = await res.json();
      if (data.groups) setGroups(data.groups);
      setLastUpdated(new Date().toLocaleTimeString("ar-SA", { timeZone: "Asia/Riyadh" }));
    } catch (e) {
      console.error("Failed to load matches:", e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadMatches();
    const interval = setInterval(() => loadMatches(true), 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [loadMatches]);

  const todayArabic = new Date().toLocaleDateString("ar-SA", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Riyadh",
  });

  return (
    <div className="min-h-screen bg-background" dir="rtl">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-card/80 backdrop-blur-xl border-b border-border/50">
        <div className="max-w-2xl mx-auto flex items-center gap-3 px-4 py-3">
          <button
            onClick={() => navigate('/')}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-foreground/80 hover:bg-muted transition-colors"
          >
            <ArrowRight className="h-5 w-5" />
          </button>
          <Trophy className="h-5 w-5 text-primary" />
          <div className="flex-1">
            <h1 className="font-display text-base font-bold text-foreground">مباريات اليوم</h1>
            <p className="text-[11px] text-muted-foreground">{todayArabic}</p>
          </div>
          <button
            onClick={() => loadMatches(true)}
            disabled={refreshing}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>
        {lastUpdated && (
          <div className="text-center pb-1.5">
            <span className="text-[10px] text-muted-foreground/60">آخر تحديث: {lastUpdated}</span>
          </div>
        )}
      </header>

      {/* Content */}
      <main className="max-w-2xl mx-auto px-4 py-4 space-y-4 pb-24">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">جاري تحميل المباريات...</p>
          </div>
        ) : groups.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3 text-center">
            <Trophy className="h-12 w-12 text-muted-foreground/30" />
            <h2 className="font-display text-lg font-bold text-foreground">لا توجد مباريات اليوم</h2>
            <p className="text-sm text-muted-foreground">تفقد الصفحة لاحقاً</p>
          </div>
        ) : (
          groups.map((group) => <LeagueBlock key={group.leagueId} group={group} />)
        )}
      </main>

      {/* Footer */}
      <div className="fixed bottom-0 inset-x-0 bg-gradient-to-t from-background via-background to-transparent pt-8 pb-4 pointer-events-none">
        <div className="flex items-center justify-center gap-2 opacity-40">
          <img src={logoIcon} alt="" className="h-5 w-5" />
          <span className="font-display text-[10px] text-muted-foreground">فليكس برو — متجر سوبريم</span>
        </div>
      </div>
    </div>
  );
}
