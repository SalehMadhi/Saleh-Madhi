import { useState, useEffect, useRef, useCallback } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Loader2, Upload, X, Plus } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { showBottomToast } from '@/components/ui/BottomToast';

interface Broadcaster {
  id: string;
  name: string;
  logo_url: string | null;
}

interface BroadcasterSelectProps {
  value: string;
  logoValue: string;
  onSelect: (name: string, logoUrl: string) => void;
}

export default function BroadcasterSelect({ value, logoValue, onSelect }: BroadcasterSelectProps) {
  const [broadcasters, setBroadcasters] = useState<Broadcaster[]>([]);
  const [query, setQuery] = useState(value);
  const [showDropdown, setShowDropdown] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [addingNew, setAddingNew] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync external value
  useEffect(() => { setQuery(value); }, [value]);

  // Load broadcasters once
  useEffect(() => {
    supabase.from('broadcasters').select('*').order('name').then(({ data }) => {
      if (data) setBroadcasters(data as Broadcaster[]);
    });
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const filtered = broadcasters.filter(b =>
    b.name.toLowerCase().includes(query.toLowerCase())
  );

  const exactMatch = broadcasters.find(b => b.name === query);

  const handleSelect = (b: Broadcaster) => {
    setQuery(b.name);
    onSelect(b.name, b.logo_url || '');
    setShowDropdown(false);
  };

  const handleUploadLogo = useCallback(async (file: File, broadcasterName: string) => {
    setUploading(true);
    try {
      const ext = file.name.split('.').pop() || 'png';
      const fileName = `broadcaster-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

      const { error: uploadErr } = await supabase.storage
        .from('broadcaster-logos')
        .upload(fileName, file, { upsert: true });

      if (uploadErr) throw uploadErr;

      const { data: { publicUrl } } = supabase.storage
        .from('broadcaster-logos')
        .getPublicUrl(fileName);

      return publicUrl;
    } catch (err: any) {
      showBottomToast('فشل رفع الشعار: ' + (err.message || ''));
      return null;
    } finally {
      setUploading(false);
    }
  }, []);

  const handleAddNew = async () => {
    if (!query.trim()) return;
    setAddingNew(true);
    try {
      // Check if user selected a file
      let logoUrl: string | null = null;
      if (fileInputRef.current?.files?.[0]) {
        logoUrl = await handleUploadLogo(fileInputRef.current.files[0], query.trim());
      }

      const { data, error } = await supabase.from('broadcasters').insert({
        name: query.trim(),
        logo_url: logoUrl,
      }).select().single();

      if (error) {
        if (error.code === '23505') {
          showBottomToast('هذا الناقل موجود مسبقاً');
        } else {
          throw error;
        }
        return;
      }

      const newB = data as Broadcaster;
      setBroadcasters(prev => [...prev, newB].sort((a, b) => a.name.localeCompare(b.name)));
      onSelect(newB.name, newB.logo_url || '');
      showBottomToast(`تم إضافة "${newB.name}" ✅`);
      setShowDropdown(false);
    } catch (err: any) {
      showBottomToast('فشل الإضافة: ' + (err.message || ''));
    } finally {
      setAddingNew(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !query.trim()) return;

    // If broadcaster exists, update its logo
    const existing = broadcasters.find(b => b.name === query.trim());
    if (existing) {
      const publicUrl = await handleUploadLogo(file, query.trim());
      if (publicUrl) {
        await supabase.from('broadcasters').update({ logo_url: publicUrl }).eq('id', existing.id);
        setBroadcasters(prev => prev.map(b => b.id === existing.id ? { ...b, logo_url: publicUrl } : b));
        onSelect(existing.name, publicUrl);
        showBottomToast('تم تحديث الشعار ✅');
      }
    }
    // Reset file input
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div ref={wrapperRef} className="relative">
      <label className="text-[11px] text-muted-foreground mb-1 block">الناقل</label>
      <div className="flex gap-1">
        <div className="relative flex-1">
          {logoValue && (
            <img
              src={logoValue}
              alt=""
              className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 object-contain rounded-sm"
              onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
            />
          )}
          <Input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              onSelect(e.target.value, logoValue);
              setShowDropdown(true);
            }}
            onFocus={() => setShowDropdown(true)}
            placeholder="اكتب اسم الناقل..."
            className={`h-8 text-xs ${logoValue ? 'pr-8' : ''}`}
          />
        </div>
        {/* Upload button */}
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="h-8 w-8 shrink-0"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          title="رفع شعار"
        >
          {uploading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Upload className="h-3 w-3" />}
        </Button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleFileChange}
        />
      </div>

      {/* Dropdown */}
      {showDropdown && (
        <div className="absolute z-50 top-full mt-1 left-0 right-0 bg-popover border border-border rounded-md shadow-lg max-h-48 overflow-y-auto">
          {filtered.length > 0 ? (
            filtered.map(b => (
              <button
                key={b.id}
                type="button"
                className="w-full flex items-center gap-2 px-3 py-2 text-xs hover:bg-accent/50 transition-colors text-right"
                onClick={() => handleSelect(b)}
              >
                {b.logo_url && (
                  <img src={b.logo_url} alt="" className="w-5 h-5 object-contain rounded-sm shrink-0" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                )}
                <span className="flex-1">{b.name}</span>
              </button>
            ))
          ) : null}

          {/* Add new option */}
          {query.trim() && !exactMatch && (
            <button
              type="button"
              className="w-full flex items-center gap-2 px-3 py-2 text-xs hover:bg-primary/10 text-primary border-t border-border/30"
              onClick={handleAddNew}
              disabled={addingNew}
            >
              {addingNew ? <Loader2 className="h-3 w-3 animate-spin" /> : <Plus className="h-3 w-3" />}
              <span>إضافة "{query.trim()}" كناقل جديد</span>
            </button>
          )}

          {filtered.length === 0 && !query.trim() && (
            <div className="px-3 py-3 text-xs text-muted-foreground text-center">
              لا يوجد ناقلين محفوظين بعد
            </div>
          )}
        </div>
      )}
    </div>
  );
}
