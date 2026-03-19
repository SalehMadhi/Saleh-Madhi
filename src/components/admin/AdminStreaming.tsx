import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import {
  Loader2, RefreshCw, Play, Square, Copy, Plus, Radio, Tv, Search, ChevronRight, ArrowRight, FolderOpen
} from 'lucide-react';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';

const VPS_API = 'http://204.168.165.147:3001';
const VPS_HLS = 'http://204.168.165.147/hls';
const API_KEY = 'SUPR4K_API_SECRET_2026';

// IPTV credentials (hardcoded)
const IPTV_SERVER = 'http://cf.supr4k.org';
const IPTV_USER = '9048d6d744';
const IPTV_PASS = '1b9138e391';

interface Channel {
  id: string;
  name: string;
  streamUrl: string;
  status: 'running' | 'stopped' | 'loading';
  addedAt: string;
}

interface IPTVCategory {
  category_id: string;
  category_name: string;
  parent_id: number;
}

interface IPTVChannel {
  num: number;
  name: string;
  stream_id: number;
  stream_icon: string;
  category_id: string;
}

async function vpsApi(path: string, body?: object) {
  const res = await fetch(`${VPS_API}${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', 'x-api-key': API_KEY },
    body: body ? JSON.stringify(body) : undefined,
  });
  return res.json();
}

async function iptvApi(action: string, params: string = '') {
  const url = `${IPTV_SERVER}/player_api.php?username=${IPTV_USER}&password=${IPTV_PASS}&action=${action}${params}`;
  const { data, error } = await supabase.functions.invoke('iptv-proxy', {
    body: { url },
  });
  if (error) throw error;
  const body = typeof data?.proxy_body === 'string' ? JSON.parse(data.proxy_body) : data?.proxy_body;
  return body;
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
  // Active channels on VPS
  const [channels, setChannels] = useState<Channel[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Add channel modal
  const [showAdd, setShowAdd] = useState(false);
  const [categories, setCategories] = useState<IPTVCategory[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<IPTVCategory | null>(null);
  const [iptvChannels, setIptvChannels] = useState<IPTVChannel[]>([]);
  const [loadingChannels, setLoadingChannels] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [categorySearch, setCategorySearch] = useState('');
  const [addingChannel, setAddingChannel] = useState<number | null>(null);

  // Load VPS status
  const loadStatus = useCallback(async () => {
    setLoading(true);
    try {
      const data = await vpsApi('/status');
      if (data.channels) {
        setChannels(data.channels.map((ch: any) => ({
          id: ch.id || ch.name,
          name: ch.name,
          streamUrl: `${VPS_HLS}/${ch.id || ch.name}/stream.m3u8`,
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

  // Fetch IPTV categories when modal opens
  const fetchCategories = useCallback(async () => {
    setLoadingCategories(true);
    try {
      const data = await iptvApi('get_live_categories');
      if (Array.isArray(data)) {
        setCategories(data);
      } else {
        toast.error('فشل جلب الفئات');
      }
    } catch {
      toast.error('فشل الاتصال بخادم IPTV');
    } finally {
      setLoadingCategories(false);
    }
  }, []);

  // Fetch channels for a category
  const fetchChannelsForCategory = async (cat: IPTVCategory) => {
    setSelectedCategory(cat);
    setLoadingChannels(true);
    setSearchQuery('');
    try {
      const data = await iptvApi('get_live_streams', `&category_id=${cat.category_id}`);
      if (Array.isArray(data)) {
        setIptvChannels(data);
      } else {
        toast.error('فشل جلب القنوات');
      }
    } catch {
      toast.error('فشل جلب القنوات');
    } finally {
      setLoadingChannels(false);
    }
  };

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

  // Add channel from IPTV list → send to VPS
  const handleAddChannel = async (ch: IPTVChannel) => {
    setAddingChannel(ch.stream_id);
    const slug = ch.name.replace(/[^a-zA-Z0-9\u0600-\u06FF]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').toLowerCase() || `stream-${ch.stream_id}`;
    const url = `${IPTV_SERVER}/live/${IPTV_USER}/${IPTV_PASS}/${ch.stream_id}.ts`;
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
    setSelectedCategory(null);
    setIptvChannels([]);
    setSearchQuery('');
    setCategorySearch('');
    setAddingChannel(null);
  };

  const openAddModal = () => {
    setShowAdd(true);
    resetModal();
    if (categories.length === 0) {
      fetchCategories();
    }
  };

  const filteredCategories = categories.filter(cat =>
    cat.category_name?.toLowerCase().includes(categorySearch.toLowerCase())
  );

  const filteredChannels = iptvChannels.filter(ch =>
    ch.name?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="font-bold text-sm flex items-center gap-1.5">
          <Radio className="h-4 w-4 text-destructive" />
          البث المباشر
        </h2>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={loadStatus} className="h-8 text-xs gap-1">
            <RefreshCw className="h-3.5 w-3.5" /> تحديث
          </Button>
          <Button size="sm" onClick={openAddModal} className="h-8 text-xs gap-1">
            <Plus className="h-3.5 w-3.5" /> إضافة قناة
          </Button>
        </div>
      </div>

      {/* Active Channels on VPS */}
      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : channels.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Tv className="h-12 w-12 mx-auto text-muted-foreground/30 mb-3" />
            <p className="text-muted-foreground text-sm">لا توجد قنوات بث حالياً</p>
            <Button size="sm" className="mt-4 text-xs" onClick={openAddModal}>
              <Plus className="h-3.5 w-3.5 ml-1" /> إضافة أول قناة
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {channels.map((ch) => (
            <Card key={ch.id} className="overflow-hidden">
              <CardContent className="p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm">{ch.name}</span>
                    <StatusBadge status={ch.status} />
                  </div>
                  <span className="text-[10px] text-muted-foreground">
                    {new Date(ch.addedAt).toLocaleDateString('ar-SA')}
                  </span>
                </div>
                <div className="flex items-center gap-2 bg-muted/30 rounded-md px-2 py-1.5">
                  <code className="text-[10px] text-muted-foreground truncate flex-1" dir="ltr">
                    {ch.streamUrl}
                  </code>
                  <Button variant="ghost" size="sm" className="h-6 w-6 p-0 shrink-0" onClick={() => copyUrl(ch.streamUrl)}>
                    <Copy className="h-3 w-3" />
                  </Button>
                </div>
                <div className="flex gap-2 justify-end">
                  {ch.status === 'running' ? (
                    <Button variant="destructive" size="sm" className="h-7 text-xs gap-1" disabled={actionLoading === ch.id} onClick={() => handleStop(ch)}>
                      {actionLoading === ch.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Square className="h-3 w-3" />}
                      إيقاف
                    </Button>
                  ) : (
                    <Button size="sm" className="h-7 text-xs gap-1" disabled={actionLoading === ch.id} onClick={() => handleStart(ch)}>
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
        <DialogContent className="max-w-md max-h-[85vh] flex flex-col" dir="rtl">
          <DialogHeader>
            <DialogTitle className="text-sm flex items-center gap-2">
              <Plus className="h-4 w-4" />
              {selectedCategory ? (
                <span className="flex items-center gap-1">
                  <button onClick={() => { setSelectedCategory(null); setIptvChannels([]); setSearchQuery(''); }} className="text-primary hover:underline">الفئات</button>
                  <ChevronRight className="h-3 w-3 text-muted-foreground rotate-180" />
                  <span>{selectedCategory.category_name}</span>
                </span>
              ) : (
                'اختر فئة القنوات'
              )}
            </DialogTitle>
          </DialogHeader>

          {!selectedCategory ? (
            /* Step 1: Categories */
            <div className="space-y-3 flex-1 min-h-0 flex flex-col">
              <Input
                value={categorySearch}
                onChange={(e) => setCategorySearch(e.target.value)}
                placeholder="ابحث عن فئة..."
                className="h-8 text-xs shrink-0"
              />
              {loadingCategories ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
              ) : (
                <div className="overflow-y-auto flex-1 space-y-1">
                  {filteredCategories.length === 0 ? (
                    <p className="text-xs text-muted-foreground text-center py-4">لا توجد فئات</p>
                  ) : (
                    filteredCategories.map((cat) => (
                      <button
                        key={cat.category_id}
                        onClick={() => fetchChannelsForCategory(cat)}
                        className="w-full flex items-center justify-between p-2.5 rounded-md border border-border/40 hover:bg-muted/40 transition-colors text-right"
                      >
                        <div className="flex items-center gap-2">
                          <FolderOpen className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                          <span className="text-xs font-medium">{cat.category_name}</span>
                        </div>
                        <ArrowRight className="h-3.5 w-3.5 text-muted-foreground rotate-180" />
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          ) : (
            /* Step 2: Channels in selected category */
            <div className="space-y-3 flex-1 min-h-0 flex flex-col">
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث عن قناة..."
                className="h-8 text-xs shrink-0"
              />
              {loadingChannels ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
              ) : (
                <div className="overflow-y-auto flex-1 space-y-1">
                  {filteredChannels.length === 0 ? (
                    <p className="text-xs text-muted-foreground text-center py-4">لا توجد قنوات</p>
                  ) : (
                    filteredChannels.map((ch) => (
                      <div
                        key={ch.stream_id}
                        className="flex items-center justify-between p-2 rounded-md border border-border/40 hover:bg-muted/30 transition-colors"
                      >
                        <div className="flex items-center gap-2 flex-1 min-w-0">
                          {ch.stream_icon && (
                            <img
                              src={ch.stream_icon}
                              alt=""
                              className="w-6 h-6 rounded object-contain shrink-0"
                              onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                            />
                          )}
                          <span className="text-xs font-semibold truncate">{ch.name}</span>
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
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
