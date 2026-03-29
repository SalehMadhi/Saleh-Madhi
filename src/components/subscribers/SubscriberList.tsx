import React, { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Search, X, Copy, CheckCircle, Send, Loader2, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { useDebounce } from '@/hooks/useDebounce';
import { buildM3ULink, buildWhatsAppURL } from '@/config/xtream';

type StatusFilter = 'all' | 'active' | 'expiring' | 'expired';
type SortFilter = 'newest' | 'oldest' | 'name';

interface SubscriberRow {
  id: string;
  phone: string;
  username: string | null;
  password: string | null;
  package_name: string | null;
  expires_at: string | null;
  created_at: string;
  customer_name: string | null;
}

const PAGE_SIZE = 10;

const getStatus = (expiresAt: string | null): 'active' | 'expiring' | 'expired' => {
  if (!expiresAt) return 'expired';
  const now = new Date();
  const exp = new Date(expiresAt);
  if (exp < now) return 'expired';
  const twoDays = new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000);
  if (exp <= twoDays) return 'expiring';
  return 'active';
};

const computeExpiry = (confirmedAt: string | null, durationMonths: number): string | null => {
  if (!confirmedAt) return null;
  const d = new Date(confirmedAt);
  d.setMonth(d.getMonth() + durationMonths);
  return d.toISOString();
};

const statusLabel: Record<string, string> = { active: 'فعال', expiring: 'ينتهي قريباً', expired: 'منتهي' };
const statusColor: Record<string, string> = {
  active: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
  expiring: 'bg-orange-500/20 text-orange-400 border-orange-500/30',
  expired: 'bg-red-500/20 text-red-400 border-red-500/30',
};

const DURATION_OPTIONS = [
  { days: 30, label: 'شهر واحد', desc: '30 يوم' },
  { days: 90, label: '3 أشهر', desc: '90 يوم' },
  { days: 180, label: '6 أشهر', desc: '180 يوم' },
  { days: 365, label: 'سنة كاملة', desc: '365 يوم' },
];

const SubscriberList: React.FC = () => {
  const [subscribers, setSubscribers] = useState<SubscriberRow[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [sortFilter, setSortFilter] = useState<SortFilter>('newest');
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [sendingId, setSendingId] = useState<string | null>(null);

  // Renewal modal state
  const [renewTarget, setRenewTarget] = useState<SubscriberRow | null>(null);
  const [renewDuration, setRenewDuration] = useState<number | null>(null);
  const [sallaOrderNumber, setSallaOrderNumber] = useState('');
  const [renewLoading, setRenewLoading] = useState(false);
  const [renewError, setRenewError] = useState<string | null>(null);

  const debouncedSearch = useDebounce(searchTerm, 300);

  const fetchSubscribers = useCallback(async () => {
    setLoading(true);
    try {
      let query = supabase
        .from('orders')
        .select('id, customer_phone, customer_name, iptv_username, iptv_password, product_name, confirmed_at, duration_months, created_at, status, subscription_id, subscriptions(expires_at)', { count: 'exact' })
        .not('iptv_username', 'is', null)
        .neq('iptv_username', '')
        .in('status', ['completed', 'completed_manual', 'renewal_completed']);

      if (debouncedSearch.trim()) {
        const s = debouncedSearch.trim();
        query = query.or(`iptv_username.ilike.%${s}%,iptv_password.ilike.%${s}%,customer_phone.ilike.%${s}%,customer_name.ilike.%${s}%,product_name.ilike.%${s}%`);
      }

      if (sortFilter === 'newest') query = query.order('created_at', { ascending: false });
      else if (sortFilter === 'oldest') query = query.order('created_at', { ascending: true });

      const from = page * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;
      query = query.range(from, to);

      const { data: orders, count, error } = await query;
      if (error) throw error;

      const toSync = (orders || [])
        .filter((o: any) => o.iptv_username && o.iptv_password)
        .reduce((acc: { username: string; password: string; subscriptionId?: string }[], o: any) => {
          if (!acc.some(x => x.username === o.iptv_username)) {
            acc.push({ username: o.iptv_username, password: o.iptv_password, subscriptionId: o.subscription_id || undefined });
          }
          return acc;
        }, []);

      const buildRows = (ordersData: any[], syncedMap?: Record<string, { expiresAt: string }>) => {
        return ordersData.map((o: any) => {
          const synced = syncedMap?.[o.iptv_username];
          return {
            id: o.id,
            phone: o.customer_phone,
            username: o.iptv_username,
            password: o.iptv_password,
            package_name: o.product_name,
            expires_at: synced?.expiresAt || o.subscriptions?.expires_at || computeExpiry(o.confirmed_at, o.duration_months),
            created_at: o.created_at,
            customer_name: o.customer_name,
          };
        });
      };

      const applyFilters = (rows: SubscriberRow[]) => {
        let filtered = rows;
        if (statusFilter !== 'all') {
          filtered = filtered.filter(r => getStatus(r.expires_at) === statusFilter);
        }
        if (sortFilter === 'name') {
          filtered.sort((a, b) => (a.customer_name || a.phone).localeCompare(b.customer_name || b.phone, 'ar'));
        }
        return filtered;
      };

      let rows = applyFilters(buildRows(orders || []));
      setSubscribers(rows);
      setTotalCount(statusFilter === 'all' ? (count || 0) : rows.length);
      setLoading(false);

      if (toSync.length > 0) {
        try {
          const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
          const anonKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
          const syncRes = await fetch(`${supabaseUrl}/functions/v1/orders-api?action=sync_subscriptions`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'apikey': anonKey, 'Authorization': `Bearer ${anonKey}` },
            body: JSON.stringify({ usernames: toSync.slice(0, 20) }),
          });
          const syncResult = await syncRes.json();
          if (syncResult?.synced && Object.keys(syncResult.synced).length > 0) {
            const updatedRows = applyFilters(buildRows(orders || [], syncResult.synced));
            setSubscribers(updatedRows);
            setTotalCount(statusFilter === 'all' ? (count || 0) : updatedRows.length);
          }
        } catch (syncErr) {
          console.warn('[SubscriberList] Neo 4K sync failed (non-blocking):', syncErr);
        }
      }
      return;
    } catch (err: any) {
      console.error('Failed to fetch subscribers:', err);
      toast({ title: 'خطأ', description: 'فشل في جلب البيانات', variant: 'destructive' });
      setLoading(false);
    }
  }, [page, debouncedSearch, statusFilter, sortFilter]);

  useEffect(() => {
    fetchSubscribers();
  }, [fetchSubscribers]);

  useEffect(() => {
    setPage(0);
  }, [debouncedSearch, statusFilter, sortFilter]);

  const totalPages = Math.ceil(totalCount / PAGE_SIZE);

  const copyToClipboard = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(key);
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      toast({ title: 'خطأ', description: 'فشل في النسخ', variant: 'destructive' });
    }
  };

  const formatDate = (d: string | null) => {
    if (!d) return '—';
    const dt = new Date(d); return `${dt.getDate().toString().padStart(2,'0')}/${(dt.getMonth()+1).toString().padStart(2,'0')}/${dt.getFullYear()}`;
  };

  const openRenewModal = (sub: SubscriberRow) => {
    setRenewTarget(sub);
    setRenewDuration(null);
    setSallaOrderNumber('');
    setRenewLoading(false);
    setRenewError(null);
  };

  const handleRenew = async () => {
    if (!renewTarget || !renewDuration || !renewTarget.username || !renewTarget.password) return;
    setRenewLoading(true);
    setRenewError(null);

    try {
      const { data, error } = await supabase.functions.invoke('admin-renew-subscription', {
        body: {
          username: renewTarget.username,
          password: renewTarget.password,
          duration_days: renewDuration,
          order_id: renewTarget.id,
          salla_order_number: sallaOrderNumber.trim() || null,
        },
      });

      if (error) throw new Error(error.message || 'فشل الاتصال');
      if (!data?.success) throw new Error(data?.message || data?.error || 'فشل التجديد');

      // Update local state
      setSubscribers(prev => prev.map(s =>
        s.id === renewTarget.id
          ? { ...s, expires_at: data.new_expires_at }
          : s
      ));

      setRenewTarget(null);
      toast({ title: `✅ تم تجديد اشتراك ${renewTarget.customer_name || renewTarget.phone} حتى ${formatDate(data.new_expires_at)}` });
    } catch (err: any) {
      setRenewError(err.message || '❌ فشل التجديد — تحقق من اليوزر والباسورد');
    } finally {
      setRenewLoading(false);
    }
  };

  return (
    <div className="space-y-4 p-3">
      {/* Search */}
      <div className="relative">
        <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          value={searchTerm}
          onChange={e => setSearchTerm(e.target.value)}
          placeholder="بحث بالاسم، رقم الجوال، اليوزر، الباسورد..."
          className="pr-10 pl-10 h-11 rounded-full bg-card border-border"
          dir="rtl"
        />
        {searchTerm && (
          <button onClick={() => setSearchTerm('')} className="absolute left-3 top-1/2 -translate-y-1/2">
            <X className="h-4 w-4 text-muted-foreground" />
          </button>
        )}
      </div>

      {/* Stats badge */}
      <div className="flex items-center justify-center">
        <span className="text-xs bg-primary/10 text-primary px-3 py-1 rounded-full font-medium">
          إجمالي المشتركين: {totalCount}
        </span>
      </div>

      {/* Status filters */}
      <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
        {([['all', 'الكل'], ['active', 'فعال'], ['expiring', 'ينتهي قريباً'], ['expired', 'منتهي']] as const).map(([val, label]) => (
          <button
            key={val}
            onClick={() => setStatusFilter(val)}
            className={`shrink-0 px-4 py-2 rounded-full text-sm font-medium transition-all min-h-[44px] ${
              statusFilter === val
                ? 'bg-primary text-primary-foreground'
                : 'bg-card text-muted-foreground border border-border hover:bg-muted/50'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Sort filters */}
      <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
        {([['newest', 'الأحدث'], ['oldest', 'الأقدم'], ['name', 'الاسم أ-ي']] as const).map(([val, label]) => (
          <button
            key={val}
            onClick={() => setSortFilter(val)}
            className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-all min-h-[36px] ${
              sortFilter === val
                ? 'bg-secondary text-secondary-foreground'
                : 'bg-card/50 text-muted-foreground border border-border/50 hover:bg-muted/30'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Loading */}
      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : subscribers.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">لا يوجد مشتركين</div>
      ) : (
        <div className="space-y-3">
          {subscribers.map((sub) => {
            const status = getStatus(sub.expires_at);
            const m3uLink = sub.username && sub.password ? buildM3ULink(sub.username, sub.password) : null;

            return (
              <div key={sub.id} className="bg-card rounded-xl border border-border p-4 space-y-3">
                {/* Name & Status */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold text-foreground truncate">{sub.customer_name || sub.phone}</h3>
                    <p className="text-xs text-muted-foreground mt-0.5" dir="ltr">{sub.phone}</p>
                  </div>
                  <span className={`shrink-0 text-[11px] font-medium px-2.5 py-1 rounded-full border ${statusColor[status]}`}>
                    {statusLabel[status]}
                  </span>
                </div>

                {/* Details grid */}
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <span className="text-[10px] text-muted-foreground">اليوزر</span>
                    <p className="font-mono text-xs text-foreground" dir="ltr">{sub.username || '—'}</p>
                  </div>
                  <div>
                    <span className="text-[10px] text-muted-foreground">الباسورد</span>
                    <p className="font-mono text-xs text-foreground" dir="ltr">{sub.password || '—'}</p>
                  </div>
                  <div>
                    <span className="text-[10px] text-muted-foreground">الباقة</span>
                    <p className="text-xs text-foreground">{sub.package_name || '—'}</p>
                  </div>
                  <div>
                    <span className="text-[10px] text-muted-foreground">ينتهي في</span>
                    <p className="text-xs text-foreground">{formatDate(sub.expires_at)}</p>
                  </div>
                </div>

                {/* M3U Link */}
                {m3uLink && (
                  <div className="flex items-center gap-2 bg-background/50 rounded-lg px-3 py-2">
                    <code className="text-[10px] text-muted-foreground flex-1 overflow-hidden text-ellipsis whitespace-nowrap" dir="ltr">
                      {m3uLink}
                    </code>
                    <button
                      onClick={() => copyToClipboard(m3uLink, `m3u-${sub.id}`)}
                      className="shrink-0 h-7 w-7 flex items-center justify-center rounded hover:bg-muted/50"
                    >
                      {copiedField === `m3u-${sub.id}` ? (
                        <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-muted-foreground" />
                      )}
                    </button>
                  </div>
                )}

                {/* Action buttons */}
                <div className="grid grid-cols-3 gap-2 mt-1">
                  {sub.phone ? (
                    <>
                      <a
                        href={buildWhatsAppURL(sub.phone)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-white text-[11px] font-semibold min-h-[44px] transition-all shadow-sm hover:shadow-md"
                        style={{ background: 'linear-gradient(135deg, #25D366, #128C7E)' }}
                      >
                        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current shrink-0"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
                        واتساب
                      </a>
                      <button
                        disabled={sendingId === sub.id}
                        onClick={async () => {
                          setSendingId(sub.id);
                          try {
                            const { error } = await supabase.functions.invoke('send-subscriber-info', {
                              body: {
                                phone: sub.phone,
                                name: sub.customer_name || sub.phone,
                                username: sub.username,
                                password: sub.password,
                              },
                            });
                            if (error) throw error;
                            toast({ title: '✅ تم إرسال المعلومات بنجاح' });
                          } catch (err: any) {
                            console.error('Send info failed:', err);
                            toast({ title: 'فشل إرسال الرسالة', description: err.message, variant: 'destructive' });
                          } finally {
                            setSendingId(null);
                          }
                        }}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-white text-[11px] font-semibold min-h-[44px] transition-all shadow-sm hover:shadow-md disabled:opacity-50"
                        style={{ background: 'linear-gradient(135deg, #6366f1, #8b5cf6)' }}
                      >
                        {sendingId === sub.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                        ) : (
                          <Send className="w-3.5 h-3.5 shrink-0" />
                        )}
                        {sendingId === sub.id ? 'إرسال...' : 'إرسال المعلومات'}
                      </button>
                    </>
                  ) : (
                    <span className="col-span-2 text-xs text-muted-foreground text-center py-2">لا يوجد رقم</span>
                  )}
                  <button
                    onClick={() => openRenewModal(sub)}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-white text-[11px] font-semibold min-h-[44px] transition-all shadow-sm hover:shadow-md"
                    style={{ background: 'linear-gradient(135deg, #f59e0b, #ef4444)' }}
                  >
                    <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                    تجديد
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-1 pt-2 pb-4">
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9"
            disabled={page === 0}
            onClick={() => setPage(p => Math.max(0, p - 1))}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
          {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
            let pageNum: number;
            if (totalPages <= 5) {
              pageNum = i;
            } else if (page < 3) {
              pageNum = i;
            } else if (page > totalPages - 4) {
              pageNum = totalPages - 5 + i;
            } else {
              pageNum = page - 2 + i;
            }
            return (
              <button
                key={pageNum}
                onClick={() => setPage(pageNum)}
                className={`h-9 w-9 rounded-lg text-sm font-medium transition-colors ${
                  page === pageNum ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted/50'
                }`}
              >
                {pageNum + 1}
              </button>
            );
          })}
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9"
            disabled={page >= totalPages - 1}
            onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
        </div>
      )}

      {/* Renewal Modal */}
      <Dialog open={!!renewTarget} onOpenChange={(open) => { if (!open) setRenewTarget(null); }}>
        <DialogContent className="sm:max-w-md" dir="rtl">
          <DialogHeader>
            <DialogTitle className="text-center text-lg">تجديد اشتراك</DialogTitle>
          </DialogHeader>

          {renewTarget && (
            <div className="space-y-4">
              {/* Subscriber info */}
              <div className="bg-muted/50 rounded-lg p-3 space-y-1.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">الاسم:</span>
                  <span className="font-medium text-foreground">{renewTarget.customer_name || renewTarget.phone}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">اليوزر:</span>
                  <span className="font-mono text-foreground" dir="ltr">{renewTarget.username}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">تاريخ الانتهاء الحالي:</span>
                  <span className="text-foreground">{formatDate(renewTarget.expires_at)}</span>
                </div>
              </div>

              {/* Salla order number */}
              <div>
                <label className="text-sm text-muted-foreground mb-1.5 block">رقم طلب سلة (اختياري)</label>
                <Input
                  value={sallaOrderNumber}
                  onChange={e => setSallaOrderNumber(e.target.value)}
                  placeholder="مثال: 12345"
                  dir="ltr"
                  className="h-11"
                />
              </div>

              {/* Duration selection */}
              <div>
                <label className="text-sm text-muted-foreground mb-2 block">مدة التجديد</label>
                <div className="grid grid-cols-2 gap-2">
                  {DURATION_OPTIONS.map(opt => (
                    <button
                      key={opt.days}
                      onClick={() => setRenewDuration(opt.days)}
                      className={`flex flex-col items-center justify-center p-3 rounded-xl border-2 transition-all min-h-[60px] ${
                        renewDuration === opt.days
                          ? 'border-primary bg-primary/10 text-primary'
                          : 'border-border bg-card text-foreground hover:border-primary/50'
                      }`}
                    >
                      <span className="font-semibold text-sm">{opt.label}</span>
                      <span className="text-[11px] text-muted-foreground mt-0.5">({opt.desc})</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Error */}
              {renewError && (
                <div className="bg-destructive/10 text-destructive text-sm rounded-lg p-3 text-center">
                  {renewError}
                </div>
              )}

              {/* Actions */}
              <div className="flex gap-2 pt-1">
                <Button
                  onClick={handleRenew}
                  disabled={!renewDuration || renewLoading}
                  className="flex-1 min-h-[44px] gap-2"
                >
                  {renewLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <RefreshCw className="w-4 h-4" />
                  )}
                  {renewLoading ? 'جاري التجديد...' : 'تجديد'}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setRenewTarget(null)}
                  disabled={renewLoading}
                  className="min-h-[44px]"
                >
                  إلغاء
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default SubscriberList;
