import { useState, useEffect, useCallback, lazy, Suspense } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { Loader2, Save, Trophy, RefreshCw, Megaphone, Radio } from 'lucide-react';
import BroadcasterSelect from './BroadcasterSelect';
import AdminMatchAds from './AdminMatchAds';
import { supabase } from '@/integrations/supabase/client';

const AdminStreaming = lazy(() => import('./AdminStreaming'));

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
  streamId: string;
}

function toRiyadhTime(dateStr: string): string {
  return new Date(dateStr).toLocaleTimeString("ar-SA", {
    hour: "2-digit", minute: "2-digit", timeZone: "Asia/Riyadh", hour12: false,
  });
}

type SubTab = 'broadcasts' | 'ads' | 'streaming';

export default function AdminMatches({ initialSubTab }: { initialSubTab?: SubTab }) {
  const [subTab, setSubTab] = useState<SubTab>(initialSubTab || 'broadcasts');
  const [groups, setGroups] = useState<LeagueGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [edits, setEdits] = useState<Record<number, BroadcastEdit>>({});
  const [saving, setSaving] = useState<number | null>(null);
  const [streamChannels, setStreamChannels] = useState<{ id: string; display_name: string; stream_url: string }[]>([]);

  const loadMatches = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/football-matches`, {
        headers: { apikey: ANON_KEY },
      });
      const data = await res.json();
      if (data.groups) {
        setGroups(data.groups);
        const initialEdits: Record<number, BroadcastEdit> = {};
        for (const group of data.groups) {
          for (const match of group.matches) {
            initialEdits[match.fixture.id] = {
              broadcaster: match.broadcaster || "",
              broadcasterLogo: match.broadcasterLogo || "",
              commentator: match.commentator || "",
              streamId: match.streamId || "",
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

  useEffect(() => {
    supabase.from('streams').select('id, display_name, stream_url').order('created_at', { ascending: false })
      .then(({ data }) => { if (data) setStreamChannels(data); });
  }, []);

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
          stream_id: edit.streamId || null,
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

  return (
    <div className="space-y-4">
      {/* Sub-tabs */}
      <div className="flex items-center gap-2 border-b border-border/50 pb-2">
        <button
          onClick={() => setSubTab('broadcasts')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold transition-all ${
            subTab === 'broadcasts' ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-muted/50'
          }`}
        >
          <Trophy className="h-4 w-4" />
          الناقل والمعلق
        </button>
        <button
          onClick={() => setSubTab('ads')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold transition-all ${
            subTab === 'ads' ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-muted/50'
          }`}
        >
          <Megaphone className="h-4 w-4" />
          الإعلانات
        </button>
        <button
          onClick={() => setSubTab('streaming')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold transition-all ${
            subTab === 'streaming' ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-muted/50'
          }`}
        >
          <Radio className="h-4 w-4" />
          البث المباشر
        </button>
      </div>

      {subTab === 'ads' ? (
        <AdminMatchAds />
      ) : subTab === 'streaming' ? (
        <Suspense fallback={<div className="flex justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>}>
          <AdminStreaming />
        </Suspense>
      ) : (
        <>
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-sm">مباريات اليوم</h2>
            <Button variant="outline" size="sm" onClick={loadMatches} className="h-8 text-xs gap-1">
              <RefreshCw className="h-3.5 w-3.5" /> تحديث
            </Button>
          </div>

          {loading ? (
            <div className="flex justify-center py-16">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : groups.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <Trophy className="h-12 w-12 mx-auto text-muted-foreground/30 mb-3" />
                <p className="text-muted-foreground">لا توجد مباريات اليوم</p>
              </CardContent>
            </Card>
          ) : (
            groups.map((group) => (
              <Card key={group.leagueId} className="overflow-hidden">
                <CardHeader className="py-2.5 px-3 bg-primary/5 border-b border-border/30">
                  <div className="flex items-center gap-2">
                    <img src={group.leagueLogo} alt="" className="w-5 h-5 object-contain" onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
                    <CardTitle className="text-xs">{group.leagueName}</CardTitle>
                    <span className="text-[10px] text-muted-foreground mr-auto">{group.round}</span>
                  </div>
                </CardHeader>
                <CardContent className="p-0 divide-y divide-border/30">
                  {group.matches.map((match) => {
                    const edit = edits[match.fixture.id] || { broadcaster: "", broadcasterLogo: "", commentator: "", streamId: "" };
                    return (
                      <div key={match.fixture.id} className="p-2.5 space-y-2">
                        <div className="flex items-center gap-1.5 text-xs">
                          <img src={match.teams.home.logo} alt="" className="w-4 h-4" onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
                          <span className="font-semibold truncate">{match.teams.home.name}</span>
                          <span className="text-muted-foreground mx-0.5">vs</span>
                          <img src={match.teams.away.logo} alt="" className="w-4 h-4" onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
                          <span className="font-semibold truncate">{match.teams.away.name}</span>
                          <span className="text-primary text-[10px] mr-auto font-mono">{toRiyadhTime(match.fixture.date)}</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <BroadcasterSelect
                            value={edit.broadcaster}
                            logoValue={edit.broadcasterLogo}
                            onSelect={(name, logo) => {
                              setEdits(prev => ({
                                ...prev,
                                [match.fixture.id]: { ...prev[match.fixture.id], broadcaster: name, broadcasterLogo: logo },
                              }));
                            }}
                          />
                          <div>
                            <label className="text-[10px] text-muted-foreground mb-0.5 block">المعلق</label>
                            <Input
                              value={edit.commentator}
                              onChange={(e) => updateEdit(match.fixture.id, "commentator", e.target.value)}
                              placeholder="مثال: عصام الشوالي"
                              className="h-8 text-xs"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="text-[10px] text-muted-foreground mb-0.5 block">رقم القناة (Stream ID)</label>
                          <div className="flex gap-2">
                            <Input
                              value={edit.streamId}
                              onChange={(e) => updateEdit(match.fixture.id, "streamId", e.target.value)}
                              placeholder="مثال: 285695 أو معرف بث"
                              className="h-8 text-xs font-mono flex-1"
                              dir="ltr"
                            />
                            {streamChannels.length > 0 && (
                              <Select
                                value=""
                                onValueChange={(val) => updateEdit(match.fixture.id, "streamId", val)}
                              >
                                <SelectTrigger className="h-8 text-xs w-[160px]">
                                  <SelectValue placeholder="من البث المباشر" />
                                </SelectTrigger>
                                <SelectContent>
                                  {streamChannels.map((sc) => (
                                    <SelectItem key={sc.id} value={sc.id} className="text-xs">
                                      {sc.display_name}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            )}
                          </div>
                        </div>
                        <div className="flex justify-end">{/* same save button */}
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
        </>
      )}
    </div>
  );
}
