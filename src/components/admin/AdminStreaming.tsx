import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import {
  Loader2, Copy, Plus, Radio, Tv, ChevronRight, ArrowRight, FolderOpen, Trash2,
} from 'lucide-react';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';

const IPTV_SERVER = 'http://cf.supr4k.org';
const IPTV_USER = '9048d6d744';
const IPTV_PASS = '1b9138e391';

interface StreamChannel {
  id: string;
  name: string;
  streamUrl: string;
  iptvStreamId: number;
  addedAt: string;
}

interface StreamChannelRow {
  id: string;
  name: string;
  stream_url: string;
  iptv_stream_id: number;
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

function mapStreamChannel(row: StreamChannelRow): StreamChannel {
  return {
    id: row.id,
    name: row.name,
    streamUrl: row.stream_url,
    iptvStreamId: Number(row.iptv_stream_id),
    addedAt: row.created_at,
  };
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
  const [channels, setChannels] = useState<StreamChannel[]>([]);
  const [loadingSavedChannels, setLoadingSavedChannels] = useState(true);

  const [showAdd, setShowAdd] = useState(false);
  const [categories, setCategories] = useState<IPTVCategory[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<IPTVCategory | null>(null);
  const [iptvChannels, setIptvChannels] = useState<IPTVChannel[]>([]);
  const [loadingChannels, setLoadingChannels] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [categorySearch, setCategorySearch] = useState('');
  const [addingChannel, setAddingChannel] = useState<number | null>(null);
  const [removingChannelId, setRemovingChannelId] = useState<string | null>(null);

  const fetchSavedChannels = useCallback(async () => {
    setLoadingSavedChannels(true);
    try {
      const { data, error } = await supabase
        .from('stream_channels')
        .select('id, name, stream_url, iptv_stream_id, created_at')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setChannels(((data ?? []) as StreamChannelRow[]).map(mapStreamChannel));
    } catch (err: any) {
      toast.error(`فشل جلب القنوات المحفوظة: ${err.message || 'خطأ غير معروف'}`);
    } finally {
      setLoadingSavedChannels(false);
    }
  }, []);

  useEffect(() => {
    fetchSavedChannels();
  }, [fetchSavedChannels]);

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

  const copyUrl = (url: string) => {
    navigator.clipboard.writeText(url);
    toast.success('تم نسخ الرابط');
  };

  const handleAddChannel = async (ch: IPTVChannel) => {
    if (channels.some((channel) => channel.iptvStreamId === ch.stream_id)) {
      toast.error('هذه القناة مضافة مسبقاً');
      return;
    }

    const slug = ch.name
      .replace(/[^a-zA-Z0-9\u0600-\u06FF\s]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .toLowerCase() || `stream-${ch.stream_id}`;

    const sourceUrl = `${IPTV_SERVER}/${IPTV_USER}/${IPTV_PASS}/${ch.stream_id}`;

    setAddingChannel(ch.stream_id);
    try {
      const { data, error } = await supabase.functions.invoke('stream-control', {
        body: {
          action: 'add',
          body: {
            name: slug,
            url: sourceUrl,
          },
        },
      });

      if (error) throw error;

      const streamUrl = data?.streamUrl;
      if (!streamUrl) {
        throw new Error('لم يتم استلام رابط البث من السيرفر');
      }

      const { data: insertedChannel, error: insertError } = await supabase
        .from('stream_channels')
        .insert({
          name: ch.name,
          stream_url: streamUrl,
          iptv_stream_id: ch.stream_id,
        })
        .select('id, name, stream_url, iptv_stream_id, created_at')
        .single();

      if (insertError) throw insertError;

      setChannels((prev) => [mapStreamChannel(insertedChannel as StreamChannelRow), ...prev]);
      toast.success(`تمت إضافة "${ch.name}" ✅`);
      setShowAdd(false);
      resetModal();
    } catch (err: any) {
      toast.error(`فشل إضافة القناة: ${err.message || 'خطأ غير معروف'}`);
    } finally {
      setAddingChannel(null);
    }
  };

  const handleRemoveChannel = async (id: string) => {
    setRemovingChannelId(id);
    try {
      const { error } = await supabase.from('stream_channels').delete().eq('id', id);
      if (error) throw error;

      setChannels((prev) => prev.filter((channel) => channel.id !== id));
      toast.success('تم حذف القناة');
    } catch (err: any) {
      toast.error(`فشل حذف القناة: ${err.message || 'خطأ غير معروف'}`);
    } finally {
      setRemovingChannelId(null);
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
    if (categories.length === 0) {
      fetchCategories();
    }
  };

  const filteredCategories = categories.filter((cat) =>
    cat.category_name?.toLowerCase().includes(categorySearch.toLowerCase()),
  );

  const filteredChannels = iptvChannels.filter((ch) =>
    ch.name?.toLowerCase().includes(searchQuery.toLowerCase()),
  );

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
        <Button size="sm" onClick={openAddModal} className="h-8 text-xs gap-1">
          <Plus className="h-3.5 w-3.5" /> إضافة قناة
        </Button>
      </div>

      {loadingSavedChannels ? (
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
                  <span className="font-semibold text-sm">{ch.name}</span>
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
                <div className="flex justify-end">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs gap-1 text-destructive hover:text-destructive"
                    onClick={() => handleRemoveChannel(ch.id)}
                    disabled={removingChannelId === ch.id}
                  >
                    {removingChannelId === ch.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Trash2 className="h-3 w-3" />}
                    حذف
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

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
                    filteredChannels.map((ch) => {
                      const alreadyAdded = channels.some((channel) => channel.iptvStreamId === ch.stream_id);
                      return (
                        <div
                          key={ch.stream_id}
                          className={`flex items-center justify-between p-2 rounded-md border border-border/40 transition-colors ${alreadyAdded ? 'opacity-50 bg-muted/20' : 'hover:bg-muted/30'}`}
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
                          {alreadyAdded ? (
                            <span className="text-[10px] text-muted-foreground shrink-0 mr-2">مضافة ✓</span>
                          ) : (
                            <Button
                              size="sm"
                              className="h-6 text-[10px] gap-1 shrink-0 mr-2"
                              onClick={() => handleAddChannel(ch)}
                              disabled={addingChannel === ch.stream_id}
                            >
                              {addingChannel === ch.stream_id ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Radio className="h-3 w-3" />
                              )}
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
