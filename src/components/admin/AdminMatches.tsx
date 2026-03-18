import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import { Loader2, Save, Trophy, RefreshCw } from 'lucide-react';
import BroadcasterSelect from './BroadcasterSelect';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const ANON_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

interface Match {
  fixture: { id: number; date: string; status: { short: string; elapsed: number | null } };
  league: { id: number; name: string; logo: string; round: string };
  teams: { home: { name: string; logo: string }; away: { name: string; logo: string } };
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

interface BroadcastEdit {
  broadcaster: string;
  broadcasterLogo: string;
  commentator: string;
}

function toRiyadhTime(dateStr: string): string {
  return new Date(dateStr).toLocaleTimeString("ar-SA", {
    hour: "2-digit", minute: "2-digit", timeZone: "Asia/Riyadh", hour12: false,
  });
}

export default function AdminMatches() {
  const [groups, setGroups] = useState<LeagueGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [edits, setEdits] = useState<Record<number, BroadcastEdit>>({});
  const [saving, setSaving] = useState<number | null>(null);

  const loadMatches = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/football-matches`, {
        headers: { apikey: ANON_KEY },
      });
      const data = await res.json();
      if (data.groups) {
        setGroups(data.groups);
        // Initialize edits from existing data
        const initialEdits: Record<number, BroadcastEdit> = {};
        for (const group of data.groups) {
          for (const match of group.matches) {
            initialEdits[match.fixture.id] = {
              broadcaster: match.broadcaster || "",
              broadcasterLogo: match.broadcasterLogo || "",
              commentator: match.commentator || "",
            };
          }
        }
        setEdits(initialEdits);
      }
    } catch {
      toast.error("فشل تحميل المباريات");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadMatches(); }, [loadMatches]);

  const handleSave = async (match: Match) => {
    const edit = edits[match.fixture.id];
    if (!edit) return;

    setSaving(match.fixture.id);
    try {
      const today = new Date().toISOString().split("T")[0];
      const res = await fetch(`${SUPABASE_URL}/functions/v1/football-matches?action=save_broadcast`, {
        method: "POST",
        headers: { apikey: ANON_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({
          fixture_id: match.fixture.id,
          league_id: match.league.id,
          broadcaster: edit.broadcaster || null,
          broadcaster_logo: edit.broadcasterLogo || null,
          commentator: edit.commentator || null,
          match_date: today,
        }),
      });
      const data = await res.json();
      if (data.ok) {
        toast.success("تم الحفظ ✅");
      } else {
        throw new Error(data.error || "فشل الحفظ");
      }
    } catch (e: any) {
      toast.error(e.message || "فشل الحفظ");
    } finally {
      setSaving(null);
    }
  };

  const updateEdit = (fixtureId: number, field: keyof BroadcastEdit, value: string) => {
    setEdits(prev => ({
      ...prev,
      [fixtureId]: { ...prev[fixtureId], [field]: value },
    }));
  };

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Trophy className="h-5 w-5 text-primary" />
          <h2 className="font-bold text-lg">مباريات اليوم — الناقل والمعلق</h2>
        </div>
        <Button variant="outline" size="sm" onClick={loadMatches}>
          <RefreshCw className="h-4 w-4 ml-2" /> تحديث
        </Button>
      </div>

      {groups.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Trophy className="h-12 w-12 mx-auto text-muted-foreground/30 mb-3" />
            <p className="text-muted-foreground">لا توجد مباريات اليوم</p>
          </CardContent>
        </Card>
      ) : (
        groups.map((group) => (
          <Card key={group.leagueId} className="overflow-hidden">
            <CardHeader className="py-3 px-4 bg-primary/5 border-b border-border/30">
              <div className="flex items-center gap-3">
                <img src={group.leagueLogo} alt="" className="w-6 h-6 object-contain" onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
                <CardTitle className="text-sm">{group.leagueName}</CardTitle>
                <span className="text-[11px] text-muted-foreground mr-auto">{group.round}</span>
              </div>
            </CardHeader>
            <CardContent className="p-0 divide-y divide-border/30">
              {group.matches.map((match) => {
                const edit = edits[match.fixture.id] || { broadcaster: "", broadcasterLogo: "", commentator: "" };
                return (
                  <div key={match.fixture.id} className="p-3 space-y-2">
                    {/* Match info */}
                    <div className="flex items-center gap-2 text-sm">
                      <img src={match.teams.home.logo} alt="" className="w-5 h-5" onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
                      <span className="font-semibold">{match.teams.home.name}</span>
                      <span className="text-muted-foreground mx-1">vs</span>
                      <img src={match.teams.away.logo} alt="" className="w-5 h-5" onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
                      <span className="font-semibold">{match.teams.away.name}</span>
                      <span className="text-primary text-xs mr-auto font-mono">{toRiyadhTime(match.fixture.date)}</span>
                    </div>

                    {/* Broadcast fields */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <div>
                        <label className="text-[11px] text-muted-foreground mb-1 block">الناقل</label>
                        <Input
                          value={edit.broadcaster}
                          onChange={(e) => updateEdit(match.fixture.id, "broadcaster", e.target.value)}
                          placeholder="مثال: SSC"
                          className="h-8 text-xs"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-muted-foreground mb-1 block">شعار الناقل (URL)</label>
                        <Input
                          value={edit.broadcasterLogo}
                          onChange={(e) => updateEdit(match.fixture.id, "broadcasterLogo", e.target.value)}
                          placeholder="https://..."
                          className="h-8 text-xs"
                          dir="ltr"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-muted-foreground mb-1 block">المعلق</label>
                        <Input
                          value={edit.commentator}
                          onChange={(e) => updateEdit(match.fixture.id, "commentator", e.target.value)}
                          placeholder="مثال: عصام الشوالي"
                          className="h-8 text-xs"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <Button
                        size="sm"
                        onClick={() => handleSave(match)}
                        disabled={saving === match.fixture.id}
                        className="h-7 text-xs gap-1"
                      >
                        {saving === match.fixture.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
                        حفظ
                      </Button>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
}
