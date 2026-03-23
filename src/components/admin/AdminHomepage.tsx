import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from 'sonner';
import { Plus, Trash2, GripVertical, Loader2, Image as ImageIcon, Upload } from 'lucide-react';

type Section = 'live' | 'vod' | 'series';

interface HomepageItem {
  id: string;
  section: Section;
  name: string;
  logo_url: string;
  sort_order: number;
}

const SECTION_CONFIG: { key: Section; label: string; icon: string; nameLabel: string }[] = [
  { key: 'live', label: 'القنوات المباشرة', icon: '📺', nameLabel: 'اسم القناة' },
  { key: 'vod', label: 'أفلام', icon: '🎬', nameLabel: 'اسم المنصة' },
  { key: 'series', label: 'مسلسلات', icon: '📀', nameLabel: 'اسم المنصة' },
];

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;

export default function AdminHomepage() {
  const [items, setItems] = useState<HomepageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<Record<Section, boolean>>({ live: false, vod: false, series: false });

  const [newName, setNewName] = useState<Record<Section, string>>({ live: '', vod: '', series: '' });
  const [newLogo, setNewLogo] = useState<Record<Section, string>>({ live: '', vod: '', series: '' });
  const fileInputRefs = useRef<Record<Section, HTMLInputElement | null>>({ live: null, vod: null, series: null });

  useEffect(() => { fetchItems(); }, []);

  const fetchItems = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('homepage_content')
      .select('*')
      .order('sort_order', { ascending: true });
    if (error) toast.error('فشل تحميل البيانات');
    else setItems((data as any[]) || []);
    setLoading(false);
  };

  const uploadFile = async (section: Section, file: File) => {
    if (!file.type.startsWith('image/')) {
      toast.error('يرجى اختيار صورة');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('حجم الصورة يجب أن يكون أقل من 5MB');
      return;
    }

    setUploading(prev => ({ ...prev, [section]: true }));
    const ext = file.name.split('.').pop() || 'png';
    const path = `${section}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;

    const { error } = await supabase.storage
      .from('homepage-logos')
      .upload(path, file, { cacheControl: '31536000', upsert: false });

    if (error) {
      toast.error('فشل رفع الصورة');
      setUploading(prev => ({ ...prev, [section]: false }));
      return;
    }

    const publicUrl = `${SUPABASE_URL}/storage/v1/object/public/homepage-logos/${path}`;
    setNewLogo(prev => ({ ...prev, [section]: publicUrl }));
    toast.success('تم رفع الصورة ✅');
    setUploading(prev => ({ ...prev, [section]: false }));
  };

  const addItem = async (section: Section) => {
    const name = newName[section].trim();
    const logo_url = newLogo[section].trim();
    if (!name) { toast.error('أدخل الاسم'); return; }

    setSaving(true);
    const sectionItems = items.filter(i => i.section === section);
    const maxOrder = sectionItems.length > 0 ? Math.max(...sectionItems.map(i => i.sort_order)) : -1;

    const { data, error } = await supabase
      .from('homepage_content')
      .insert({ section, name, logo_url, sort_order: maxOrder + 1 })
      .select()
      .single();

    if (error) {
      toast.error('فشل الإضافة');
    } else {
      setItems(prev => [...prev, data as any]);
      setNewName(prev => ({ ...prev, [section]: '' }));
      setNewLogo(prev => ({ ...prev, [section]: '' }));
      toast.success('تمت الإضافة ✅');
    }
    setSaving(false);
  };

  const deleteItem = async (id: string) => {
    const { error } = await supabase.from('homepage_content').delete().eq('id', id);
    if (error) toast.error('فشل الحذف');
    else {
      setItems(prev => prev.filter(i => i.id !== id));
      toast.success('تم الحذف');
    }
  };

  const moveItem = async (id: string, section: Section, direction: 'up' | 'down') => {
    const sectionItems = items.filter(i => i.section === section).sort((a, b) => a.sort_order - b.sort_order);
    const idx = sectionItems.findIndex(i => i.id === id);
    if (idx < 0) return;
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= sectionItems.length) return;

    const item = sectionItems[idx];
    const swap = sectionItems[swapIdx];

    await Promise.all([
      supabase.from('homepage_content').update({ sort_order: swap.sort_order }).eq('id', item.id),
      supabase.from('homepage_content').update({ sort_order: item.sort_order }).eq('id', swap.id),
    ]);

    setItems(prev => prev.map(i => {
      if (i.id === item.id) return { ...i, sort_order: swap.sort_order };
      if (i.id === swap.id) return { ...i, sort_order: item.sort_order };
      return i;
    }));
  };

  if (loading) {
    return <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold">إدارة الواجهة الرئيسية</h2>
      <p className="text-sm text-muted-foreground">تحكم في محتوى قسم "استكشف المحتوى" بالصفحة الرئيسية</p>

      {SECTION_CONFIG.map(sec => {
        const sectionItems = items.filter(i => i.section === sec.key).sort((a, b) => a.sort_order - b.sort_order);

        return (
          <Card key={sec.key} className="border-border/50">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <span>{sec.icon}</span>
                {sec.label}
                <span className="text-xs text-muted-foreground font-normal">({sectionItems.length} عنصر)</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Existing items */}
              {sectionItems.length > 0 && (
                <div className="space-y-2">
                  {sectionItems.map((item, idx) => (
                    <div key={item.id} className="flex items-center gap-2 p-2 rounded-lg bg-muted/30 border border-border/30">
                      <GripVertical className="h-4 w-4 text-muted-foreground shrink-0" />
                      <span className="text-xs text-muted-foreground w-6 text-center">{idx + 1}</span>
                      {item.logo_url ? (
                        <img src={item.logo_url} alt={item.name} className="w-10 h-10 rounded-lg object-cover shrink-0 border border-border/30" />
                      ) : (
                        <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center shrink-0">
                          <ImageIcon className="h-4 w-4 text-muted-foreground" />
                        </div>
                      )}
                      <span className="flex-1 text-sm font-medium truncate">{item.name}</span>
                      <div className="flex items-center gap-1">
                        <Button variant="ghost" size="icon" className="h-7 w-7" disabled={idx === 0} onClick={() => moveItem(item.id, sec.key, 'up')}>
                          <span className="text-xs">▲</span>
                        </Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7" disabled={idx === sectionItems.length - 1} onClick={() => moveItem(item.id, sec.key, 'down')}>
                          <span className="text-xs">▼</span>
                        </Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => deleteItem(item.id)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Add new item form */}
              <div className="flex flex-col gap-3 p-3 rounded-lg border border-dashed border-border/50 bg-card/50">
                <p className="text-xs text-muted-foreground font-medium">إضافة عنصر جديد</p>
                <Input
                  placeholder={sec.nameLabel}
                  value={newName[sec.key]}
                  onChange={e => setNewName(prev => ({ ...prev, [sec.key]: e.target.value }))}
                  className="text-sm"
                  dir="rtl"
                />

                {/* Logo: upload or URL */}
                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      ref={el => { fileInputRefs.current[sec.key] = el; }}
                      onChange={e => {
                        const file = e.target.files?.[0];
                        if (file) uploadFile(sec.key, file);
                        e.target.value = '';
                      }}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="shrink-0 gap-1.5"
                      disabled={uploading[sec.key]}
                      onClick={() => fileInputRefs.current[sec.key]?.click()}
                    >
                      {uploading[sec.key] ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                      رفع صورة
                    </Button>
                    <span className="text-xs text-muted-foreground">أو</span>
                    <Input
                      placeholder="رابط الشعار (URL)"
                      value={newLogo[sec.key]}
                      onChange={e => setNewLogo(prev => ({ ...prev, [sec.key]: e.target.value }))}
                      className="flex-1 text-sm"
                      dir="ltr"
                    />
                  </div>

                  {/* Preview */}
                  {newLogo[sec.key] && (
                    <div className="flex items-center gap-2">
                      <img
                        src={newLogo[sec.key]}
                        alt="معاينة"
                        className="w-12 h-12 rounded-lg object-cover border border-border/30"
                        onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }}
                      />
                      <span className="text-xs text-green-500">✓ تم تحديد الصورة</span>
                    </div>
                  )}
                </div>

                <Button
                  onClick={() => addItem(sec.key)}
                  disabled={saving || !newName[sec.key].trim()}
                  size="sm"
                  className="self-start gap-1.5"
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                  إضافة
                </Button>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
