import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Loader2, Copy, Plus, Radio, Tv, ChevronRight, ArrowRight, FolderOpen, Trash2, Play, Square, RefreshCw,
} from 'lucide-react';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { showBottomToast } from '@/components/ui/BottomToast';

const IPTV_SERVER = 'http://cf.supr4k.org';
const IPTV_USER = 'fef762571741';
const IPTV_PASS = 'a526f1c75a';

interface StreamRecord {
  id: string;
  display_name: string;
  stream_url: string;
  iptv_url: string;
  status: string;
  created_at: string;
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

async function vpsAction(action: string, body?: any) {
  const { data, error } = await supabase.functions.invoke('stream-control', {
    body: { action, body },
  });
  if (error) throw error;
  return data;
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

export default function AdminStreaming() {
  const [channels, setChannels] = useState<StreamRecord[]>([]);
  const [loadingChannels, setLoadingChannels] = useState(true);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [showAdd, setShowAdd] = useState(false);
  const [categories, setCategories] = useState<IPTVCategory[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<IPTVCategory | null>(null);
  const [iptvChannels, setIptvChannels] = useState<IPTVChannel[]>([]);
  const [loadingIptvChannels, setLoadingIptvChannels] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [categorySearch, setCategorySearch] = useState('');
  const [addingChannel, setAddingChannel] = useState<number | null>(null);

  const fetchChannels = useCallback(async () => {
    setLoadingChannels(true);
    try {
      const { data, error } = await supabase
        .from('streams')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      setChannels(data || []);
    } catch (err: any) {
      showBottomToast(`فشل جلب القنوات: ${err.message || 'خطأ غير معروف'}`);
    } finally {
      setLoadingChannels(false);
    }
  }, []);

  useEffect(() => {
    fetchChannels();
  }, [fetchChannels]);

  const handleToggle = async (ch: StreamRecord) => {
    const action = ch.status === 'running' ? `stop/${ch.id}` : `start/${ch.id}`;
    setTogglingId(ch.id);
    try {
      const data = await vpsAction(action);
      if (data?.success) {
        const newStatus = ch.status === 'running' ? 'stopped' : 'running';
        setChannels((prev) =>
          prev.map((c) => c.id === ch.id ? { ...c, status: newStatus } : c)
        );
        // Update status in Supabase too
        await supabase.from('streams').update({ status: newStatus }).eq('id', ch.id);
        showBottomToast(ch.status === 'running' ? 'تم إيقاف البث' : 'تم تشغيل البث');
      } else {
        throw new Error(data?.error || 'فشلت العملية');
      }
    } catch (err: any) {
      showBottomToast(err.message || 'خطأ غير معروف');
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async (ch: StreamRecord) => {
    if (!confirm(`هل تريد حذف "${ch.display_name}"؟`)) return;
    setDeletingId(ch.id);
    try {
      try { await vpsAction(`stop/${ch.id}`); } catch {}
      try { await vpsAction(`remove/${ch.id}`); } catch {}
      const { error } = await supabase.from('streams').delete().eq('id', ch.id);
      if (error) throw error;
      setChannels((prev) => prev.filter((c) => c.id !== ch.id));
      showBottomToast(`تم حذف "${ch.display_name}"`);
    } catch (err: any) {
      showBottomToast(`فشل الحذف: ${err.message || 'خطأ غير معروف'}`);
    } finally {
      setDeletingId(null);
    }
  };

  const copyUrl = (url: string) => {
    navigator.clipboard.writeText(url);
    showBottomToast('تم نسخ الرابط');
  };

  // ─── Add channel flow ───
  const fetchCategories = useCallback(async () => {
    setLoadingCategories(true);
    try {
      const data = await iptvApi('get_live_categories');
      if (Array.isArray(data)) setCategories(data);
      else showBottomToast('فشل جلب الفئات');
    } catch {
      showBottomToast('فشل الاتصال بخادم IPTV');
    } finally {
      setLoadingCategories(false);
    }
  }, []);

  const fetchChannelsForCategory = async (cat: IPTVCategory) => {
    setSelectedCategory(cat);
    setLoadingIptvChannels(true);
    setSearchQuery('');
    try {
      const data = await iptvApi('get_live_streams', `&category_id=${cat.category_id}`);
      if (Array.isArray(data)) setIptvChannels(data);
      else showBottomToast('فشل جلب القنوات');
    } catch {
      showBottomToast('فشل جلب القنوات');
    } finally {
      setLoadingIptvChannels(false);
    }
  };

  const handleAddChannel = async (ch: IPTVChannel) => {
    if (channels.some((c) => c.display_name === ch.name)) {
      showBottomToast('هذه القناة مضافة مسبقاً');
      return;
    }

    const sourceUrl = `${IPTV_SERVER}/live/${IPTV_USER}/${IPTV_PASS}/${ch.stream_id}.m3u8`;

    setAddingChannel(ch.stream_id);
    try {
      const data = await vpsAction('add', { displayName: ch.name, url: sourceUrl });

      if (!data?.success || !data?.streamUrl) {
        throw new Error(data?.error || 'لم يتم استلام رابط البث من السيرفر');
      }

      // Save to Supabase
      const { error: insertError } = await supabase.from('streams').insert({
        id: data.id,
        display_name: ch.name,
        stream_url: data.streamUrl,
        iptv_url: sourceUrl,
        status: 'running',
      });
      if (insertError) throw insertError;

      await fetchChannels();
      showBottomToast(`تمت إضافة "${ch.name}" ✅`);
      setShowAdd(false);
      resetModal();
    } catch (err: any) {
      showBottomToast(`فشل إضافة القناة: ${err.message || 'خطأ غير معروف'}`);
    } finally {
      setAddingChannel(null);
    }
  };

  const resetModal = () => {
    setSelectedCategory(null);
    setIptvChannels([]);
    setSearchQuery('');
    setCategorySearch('');
  };

  const openAddModal = () => {
    setShowAdd(true);
    resetModal();
    if (categories.length === 0) fetchCategories();
  };

  const filteredCategories = categories.filter((cat) =>
    cat.category_name?.toLowerCase().includes(categorySearch.toLowerCase()),
  );
  const filteredChannels = iptvChannels.filter((ch) =>
    ch.name?.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const statusBadge = (status: string) => {
    if (status === 'running') return <Badge className="bg-emerald-600 hover:bg-emerald-700 text-[10px]">يعمل</Badge>;
    return <Badge className="bg-muted text-muted-foreground text-[10px]">متوقف</Badge>;
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-bold text-sm flex items-center gap-1.5">
          <Radio className="h-4 w-4 text-destructive" />
          البث المباشر
          {channels.length > 0 && (
            <span className="text-[10px] text-muted-foreground font-normal">({channels.length})</span>
          )}
        </h2>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={fetchChannels} className="h-8 text-xs gap-1" disabled={loadingChannels}>
            <RefreshCw className={`h-3.5 w-3.5 ${loadingChannels ? 'animate-spin' : ''}`} />
          </Button>
          <Button size="sm" onClick={openAddModal} className="h-8 text-xs gap-1">
            <Plus className="h-3.5 w-3.5" /> إضافة قناة
          </Button>
        </div>
      </div>

      {loadingChannels ? (
        <Card>
          <CardContent className="py-12 flex justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </CardContent>
        </Card>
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
                    <span className="font-semibold text-sm">{ch.display_name}</span>
                    {statusBadge(ch.status)}
                  </div>
                </div>
                <div className="flex items-center gap-2 bg-muted/30 rounded-md px-2 py-1.5">
                  <code className="text-[10px] text-muted-foreground truncate flex-1" dir="ltr">
                    {ch.stream_url}
                  </code>
                  <Button variant="ghost" size="sm" className="h-6 w-6 p-0 shrink-0" onClick={() => copyUrl(ch.stream_url)}>
                    <Copy className="h-3 w-3" />
                  </Button>
                </div>
                <div className="flex justify-end gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs gap-1 text-destructive hover:text-destructive hover:bg-destructive/10"
                    onClick={() => handleDelete(ch)}
                    disabled={deletingId === ch.id}
                  >
                    {deletingId === ch.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Trash2 className="h-3 w-3" />}
                    حذف
                  </Button>
                  <Button
                    variant={ch.status === 'running' ? 'destructive' : 'default'}
                    size="sm"
                    className="h-7 text-xs gap-1"
                    onClick={() => handleToggle(ch)}
                    disabled={togglingId === ch.id}
                  >
                    {togglingId === ch.id ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : ch.status === 'running' ? (
                      <Square className="h-3 w-3" />
                    ) : (
                      <Play className="h-3 w-3" />
                    )}
                    {ch.status === 'running' ? 'إيقاف' : 'تشغيل'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Add channel dialog */}
      <Dialog open={showAdd} onOpenChange={(open) => { if (!open) { setShowAdd(false); resetModal(); } }}>
        <DialogContent className="max-w-md max-h-[85vh] flex flex-col" dir="rtl">
          <DialogHeader>
            <DialogTitle className="text-sm flex items-center gap-2">
              <Plus className="h-4 w-4" />
              {selectedCategory ? (
                <span className="flex items-center gap-1">
                  <button onClick={() => { setSelectedCategory(null); setIptvChannels([]); setSearchQuery(''); }} className="text-primary hover:underline">الفئات</button>
                  <ChevronRight className="h-3 w-3 text-muted-foreground rotate-180" />
                  <span className="truncate">{selectedCategory.category_name}</span>
                </span>
              ) : (
                'اختر فئة القنوات'
              )}
            </DialogTitle>
          </DialogHeader>

          {!selectedCategory ? (
            <div className="space-y-3 flex-1 min-h-0 flex flex-col">
              <Input value={categorySearch} onChange={(e) => setCategorySearch(e.target.value)} placeholder="ابحث عن فئة..." className="h-8 text-xs shrink-0" />
              {loadingCategories ? (
                <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
              ) : (
                <div className="overflow-y-auto flex-1 space-y-1">
                  {filteredCategories.length === 0 ? (
                    <p className="text-xs text-muted-foreground text-center py-4">لا توجد فئات</p>
                  ) : (
                    filteredCategories.map((cat) => (
                      <button key={cat.category_id} onClick={() => fetchChannelsForCategory(cat)} className="w-full flex items-center justify-between p-2.5 rounded-md border border-border/40 hover:bg-muted/40 transition-colors text-right">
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
            <div className="space-y-3 flex-1 min-h-0 flex flex-col">
              <Input value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="ابحث عن قناة..." className="h-8 text-xs shrink-0" />
              {loadingIptvChannels ? (
                <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
              ) : (
                <div className="overflow-y-auto flex-1 space-y-1">
                  {filteredChannels.length === 0 ? (
                    <p className="text-xs text-muted-foreground text-center py-4">لا توجد قنوات</p>
                  ) : (
                    filteredChannels.map((ch) => {
                      const alreadyAdded = channels.some((c) => c.display_name === ch.name);
                      return (
                        <div key={ch.stream_id} className={`flex items-center justify-between p-2 rounded-md border border-border/40 transition-colors ${alreadyAdded ? 'opacity-50 bg-muted/20' : 'hover:bg-muted/30'}`}>
                          <div className="flex items-center gap-2 flex-1 min-w-0">
                            {ch.stream_icon && (
                              <img src={ch.stream_icon} alt="" className="w-6 h-6 rounded object-contain shrink-0" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                            )}
                            <span className="text-xs font-semibold truncate">{ch.name}</span>
                          </div>
                          {alreadyAdded ? (
                            <span className="text-[10px] text-muted-foreground shrink-0 mr-2">مضافة ✓</span>
                          ) : (
                            <Button size="sm" className="h-6 text-[10px] gap-1 shrink-0 mr-2" onClick={() => handleAddChannel(ch)} disabled={addingChannel === ch.stream_id}>
                              {addingChannel === ch.stream_id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Radio className="h-3 w-3" />}
                              {addingChannel === ch.stream_id ? 'جاري...' : 'إضافة'}
                            </Button>
                          )}
                        </div>
                      );
                    })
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
