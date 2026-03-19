import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import {
  Loader2, RefreshCw, Play, Square, Copy, Plus, Radio, Tv, X, Eye, EyeOff, Search
} from 'lucide-react';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';

const VPS_API = 'http://204.168.165.147:3001';
const VPS_HLS = 'http://204.168.165.147/hls';
const API_KEY = 'SUPR4K_API_SECRET_2026';

interface Channel {
  id: string;
  name: string;
  streamUrl: string;
  iptvUrl: string;
  status: 'running' | 'stopped' | 'loading';
  addedAt: string;
}

interface IPTVChannel {
  num: number;
  name: string;
  stream_type: string;
  stream_id: number;
  stream_icon: string;
  category_name: string;
}

async function vpsApi(path: string, body?: object) {
  const res = await fetch(`${VPS_API}${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', 'x-api-key': API_KEY },
    body: body ? JSON.stringify(body) : undefined,
  });
  return res.json();
}

function StatusBadge({ status }: { status: Channel['status'] }) {
  const map = {
    running: { label: 'يبث الآن', cls: 'text-green-400 bg-green-400/10' },
    stopped: { label: 'موقوف', cls: 'text-red-400 bg-red-400/10' },
    loading: { label: 'جارٍ...', cls: 'text-yellow-400 bg-yellow-400/10' },
  };
  const { label, cls } = map[status];
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${cls}`}>
      {status === 'running' && <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />}
      {status === 'loading' && <Loader2 className="h-2.5 w-2.5 animate-spin" />}
      {status === 'stopped' && <span className="w-1.5 h-1.5 rounded-full bg-red-400" />}
      {label}
    </span>
  );
}

export default function AdminStreaming() {
  const [channels, setChannels] = useState<Channel[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Add channel modal
  const [showAdd, setShowAdd] = useState(false);
  const [step, setStep] = useState<1 | 2>(1);
  const [iptvServer, setIptvServer] = useState('');
  const [iptvUser, setIptvUser] = useState('');
  const [iptvPass, setIptvPass] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [fetchingChannels, setFetchingChannels] = useState(false);
  const [iptvChannels, setIptvChannels] = useState<IPTVChannel[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [addingChannel, setAddingChannel] = useState<number | null>(null);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    try {
      const data = await vpsApi('/status');
      if (data.channels) {
        setChannels(data.channels.map((ch: any) => ({
          id: ch.id || ch.name,
          name: ch.name,
          streamUrl: `${VPS_HLS}/${ch.id || ch.name}/stream.m3u8`,
          iptvUrl: ch.iptvUrl || '***مخفي***',
          status: ch.status || 'stopped',
          addedAt: ch.addedAt || new Date().toISOString(),
        })));
      }
    } catch {
      toast.error('فشل الاتصال بالسيرفر');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadStatus(); }, [loadStatus]);

  const handleStart = async (channel: Channel) => {
    setActionLoading(channel.id);
    try {
      const res = await vpsApi(`/start/${channel.id}`);
      if (res.success) {
        toast.success(`تم تشغيل ${channel.name} ✅`);
        loadStatus();
      } else throw new Error(res.error);
    } catch (e: any) {
      toast.error(e.message || 'فشل التشغيل');
    } finally {
      setActionLoading(null);
    }
  };

  const handleStop = async (channel: Channel) => {
    setActionLoading(channel.id);
    try {
      const res = await vpsApi(`/stop/${channel.id}`);
      if (res.success) {
        toast.success(`تم إيقاف ${channel.name}`);
        loadStatus();
      } else throw new Error(res.error);
    } catch (e: any) {
      toast.error(e.message || 'فشل الإيقاف');
    } finally {
      setActionLoading(null);
    }
  };

  const copyUrl = (url: string) => {
    navigator.clipboard.writeText(url);
    toast.success('تم نسخ الرابط');
  };

  // Fetch IPTV channels
  const handleFetchChannels = async () => {
    if (!iptvServer || !iptvUser || !iptvPass) {
      toast.error('جميع الحقول مطلوبة');
      return;
    }
    setFetchingChannels(true);
    try {
      const res = await vpsApi('/fetch-channels', {
        server: iptvServer,
        username: iptvUser,
        password: iptvPass,
      });
      if (res.channels && res.channels.length > 0) {
        setIptvChannels(res.channels);
        setStep(2);
        toast.success(`تم جلب ${res.channels.length} قناة`);
      } else {
        toast.error(res.error || 'لم يتم العثور على قنوات');
      }
    } catch {
      toast.error('فشل جلب القنوات');
    } finally {
      setFetchingChannels(false);
    }
  };

  // Add channel from IPTV list
  const handleAddChannel = async (ch: IPTVChannel) => {
    setAddingChannel(ch.stream_id);
    const slug = ch.name.replace(/[^a-zA-Z0-9\u0600-\u06FF]/g, '-').replace(/-+/g, '-').toLowerCase();
    const url = `${iptvServer}/live/${iptvUser}/${iptvPass}/${ch.stream_id}.ts`;
    try {
      const res = await vpsApi('/add', { name: slug, url });
      if (res.success) {
        toast.success(`تم إضافة "${ch.name}" وبدأ البث ✅`);
        setShowAdd(false);
        resetModal();
        loadStatus();
      } else throw new Error(res.error);
    } catch (e: any) {
      toast.error(e.message || 'فشل الإضافة');
    } finally {
      setAddingChannel(null);
    }
  };

  const resetModal = () => {
    setStep(1);
    setIptvServer('');
    setIptvUser('');
    setIptvPass('');
    setShowPass(false);
    setIptvChannels([]);
    setSearchQuery('');
    setAddingChannel(null);
  };

  const filteredChannels = iptvChannels.filter(ch =>
    ch.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    ch.category_name?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="font-bold text-sm flex items-center gap-1.5">
          <Radio className="h-4 w-4 text-red-500" />
          البث المباشر
        </h2>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={loadStatus} className="h-8 text-xs gap-1">
            <RefreshCw className="h-3.5 w-3.5" /> تحديث
          </Button>
          <Button size="sm" onClick={() => setShowAdd(true)} className="h-8 text-xs gap-1">
            <Plus className="h-3.5 w-3.5" /> إضافة قناة
          </Button>
        </div>
      </div>

      {/* Channel List */}
      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : channels.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Tv className="h-12 w-12 mx-auto text-muted-foreground/30 mb-3" />
            <p className="text-muted-foreground text-sm">لا توجد قنوات بث حالياً</p>
            <Button size="sm" className="mt-4 text-xs" onClick={() => setShowAdd(true)}>
              <Plus className="h-3.5 w-3.5 ml-1" /> إضافة أول قناة
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {channels.map((ch) => (
            <Card key={ch.id} className="overflow-hidden">
              <CardContent className="p-3 space-y-2">
                {/* Name + Status */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm">{ch.name}</span>
                    <StatusBadge status={ch.status} />
                  </div>
                  <span className="text-[10px] text-muted-foreground">
                    {new Date(ch.addedAt).toLocaleDateString('ar-SA')}
                  </span>
                </div>

                {/* Stream URL */}
                <div className="flex items-center gap-2 bg-muted/30 rounded-md px-2 py-1.5">
                  <code className="text-[10px] text-muted-foreground truncate flex-1 dir-ltr" dir="ltr">
                    {ch.streamUrl}
                  </code>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 w-6 p-0 shrink-0"
                    onClick={() => copyUrl(ch.streamUrl)}
                  >
                    <Copy className="h-3 w-3" />
                  </Button>
                </div>

                {/* Actions */}
                <div className="flex gap-2 justify-end">
                  {ch.status === 'running' ? (
                    <Button
                      variant="destructive"
                      size="sm"
                      className="h-7 text-xs gap-1"
                      disabled={actionLoading === ch.id}
                      onClick={() => handleStop(ch)}
                    >
                      {actionLoading === ch.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Square className="h-3 w-3" />}
                      إيقاف
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      className="h-7 text-xs gap-1"
                      disabled={actionLoading === ch.id}
                      onClick={() => handleStart(ch)}
                    >
                      {actionLoading === ch.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Play className="h-3 w-3" />}
                      تشغيل
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Add Channel Dialog */}
      <Dialog open={showAdd} onOpenChange={(open) => { if (!open) { setShowAdd(false); resetModal(); } }}>
        <DialogContent className="max-w-md" dir="rtl">
          <DialogHeader>
            <DialogTitle className="text-sm flex items-center gap-2">
              <Plus className="h-4 w-4" />
              إضافة قناة جديدة
            </DialogTitle>
          </DialogHeader>

          {step === 1 ? (
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground">أدخل بيانات اشتراك IPTV لجلب القنوات المتاحة</p>
              <div>
                <label className="text-[10px] text-muted-foreground mb-0.5 block">Server URL</label>
                <Input
                  value={iptvServer}
                  onChange={(e) => setIptvServer(e.target.value)}
                  placeholder="http://example.com:port"
                  className="h-8 text-xs font-mono"
                  dir="ltr"
                />
              </div>
              <div>
                <label className="text-[10px] text-muted-foreground mb-0.5 block">Username</label>
                <Input
                  value={iptvUser}
                  onChange={(e) => setIptvUser(e.target.value)}
                  placeholder="اسم المستخدم"
                  className="h-8 text-xs font-mono"
                  dir="ltr"
                />
              </div>
              <div>
                <label className="text-[10px] text-muted-foreground mb-0.5 block">Password</label>
                <div className="relative">
                  <Input
                    type={showPass ? 'text' : 'password'}
                    value={iptvPass}
                    onChange={(e) => setIptvPass(e.target.value)}
                    placeholder="كلمة المرور"
                    className="h-8 text-xs font-mono pr-8"
                    dir="ltr"
                  />
                  <button
                    type="button"
                    className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground"
                    onClick={() => setShowPass(!showPass)}
                  >
                    {showPass ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>
              <Button
                className="w-full h-9 text-xs gap-1.5"
                onClick={handleFetchChannels}
                disabled={fetchingChannels}
              >
                {fetchingChannels ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
                جلب القنوات
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs text-muted-foreground">
                  تم العثور على {iptvChannels.length} قناة
                </p>
                <Button variant="ghost" size="sm" className="h-6 text-[10px]" onClick={() => setStep(1)}>
                  رجوع
                </Button>
              </div>
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث عن قناة..."
                className="h-8 text-xs"
              />
              <div className="max-h-[300px] overflow-y-auto space-y-1.5">
                {filteredChannels.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-4">لا توجد نتائج</p>
                ) : (
                  filteredChannels.map((ch) => (
                    <div
                      key={ch.stream_id}
                      className="flex items-center justify-between p-2 rounded-md border border-border/40 hover:bg-muted/30 transition-colors"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold truncate">{ch.name}</p>
                        {ch.category_name && (
                          <p className="text-[10px] text-muted-foreground truncate">{ch.category_name}</p>
                        )}
                      </div>
                      <Button
                        size="sm"
                        className="h-6 text-[10px] gap-1 shrink-0 mr-2"
                        disabled={addingChannel === ch.stream_id}
                        onClick={() => handleAddChannel(ch)}
                      >
                        {addingChannel === ch.stream_id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Radio className="h-3 w-3" />
                        )}
                        بث
                      </Button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
