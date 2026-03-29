import { useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Copy } from 'lucide-react';
import { showBottomToast } from '@/components/ui/BottomToast';
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;

export interface Order {
  id: string;
  order_number: string | null;
  salla_order_id: string;
  customer_phone: string;
  customer_name: string;
  product_name: string;
  amount: number;
  duration_months: number;
  status: string;
  error_message: string | null;
  retry_count: number;
  receipt_url: string | null;
  payment_method: string | null;
  admin_note: string | null;
  created_at: string;
  updated_at: string;
  iptv_username?: string | null;
  iptv_password?: string | null;
  m3u_url?: string | null;
  subscription_start?: string | null;
  subscription_end?: string | null;
  subscription_id?: string | null;
  plan_id?: string | null;
  order_type?: string;
  tamara_order_id?: string | null;
  tamara_status?: string | null;
  paypal_status?: string | null;
  parent_order_id?: string | null;
  platform_name?: string | null;
  currency?: string | null;
}

export interface Subscription {
  id: string;
  phone: string;
  username: string;
  password: string;
  host: string;
  m3u_link: string;
  package_name: string;
  duration_months: number;
  status: string;
  activated_at: string;
  expires_at: string;
  salla_order_id: string;
  iptv_sub_id: string;
  created_at: string;
}

export interface Customer {
  id: string | null;
  customer_id: string | null;
  name: string | null;
  phone: string;
  device_type: string | null;
  device_os: string | null;
  city: string | null;
  country: string | null;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string | null;
  updated_at: string | null;
  subscriptions: Subscription[];
  total_subs: number;
  active_subs: number;
}

export interface Stats {
  orders: { total: number; completed: number; pending: number; failed: number };
  subscriptions: { total: number; active: number };
  customers_count: number;
  unresolved_alerts: number;
  analytics?: {
    countries: Record<string, number>;
    cities: Record<string, number>;
    devices: Record<string, number>;
    daily_registrations: Record<string, number>;
  };
}

export interface Alert {
  id: string;
  type: string;
  message: string;
  resolved: boolean;
  created_at: string;
  details: any;
}

export interface PaymentMethodSetting {
  id: string;
  label: string;
  is_enabled: boolean;
  sort_order: number;
}

let _cachedToken: string | null = null;
let _tokenExpiry = 0;

export const getToken = async () => {
  const now = Date.now();
  if (_cachedToken && _tokenExpiry > now) return _cachedToken;
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token || '';
  if (token && data.session?.expires_at) {
    _cachedToken = token;
    // Cache until 60s before expiry
    _tokenExpiry = data.session.expires_at * 1000 - 60_000;
  }
  return token;
};

export const apiFetch = async (action: string, method = 'GET', body?: any) => {
  const token = await getToken();
  const url = `${SUPABASE_URL}/functions/v1/admin-api?action=${action}`;
  const res = await fetch(url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Request failed' }));
    throw new Error(err.error || 'Request failed');
  }
  return res.json();
};

export const formatDate = (d: string) =>
  new Date(d).toLocaleDateString('ar-SA', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

export const paymentMethodLabel = (method: string | null) => {
  const m: Record<string, string> = { bank_transfer: 'تحويل بنكي', tamara: 'تمارا', tabby: 'تابي', apple_pay: 'Apple Pay', mada: 'مدى', visa: 'فيزا', paypal: 'PayPal' };
  return m[method || ''] || method || '—';
};

export const statusBadge = (status: string) => {
  const map: Record<string, { cls: string; label: string }> = {
    completed: { cls: 'bg-emerald-600 hover:bg-emerald-700', label: 'مكتمل' },
    completed_manual: { cls: 'bg-sky-600 hover:bg-sky-700', label: 'مكتمل يدوياً' },
    renewal_completed: { cls: 'bg-teal-600 hover:bg-teal-700', label: 'تمديد مكتمل' },
    renewal_failed: { cls: 'bg-rose-600 hover:bg-rose-700', label: 'فشل التمديد' },
    active: { cls: 'bg-emerald-600 hover:bg-emerald-700', label: 'نشط' },
    pending: { cls: 'bg-yellow-600 hover:bg-yellow-700', label: 'بإنتظار المراجعة' },
    awaiting_payment: { cls: 'bg-blue-600 hover:bg-blue-700', label: 'بإنتظار الدفع' },
    failed: { cls: 'bg-red-600 hover:bg-red-700', label: 'فشل' },
    cancelled: { cls: 'bg-muted text-muted-foreground', label: 'ملغي' },
    expired: { cls: 'bg-muted text-muted-foreground', label: 'منتهي' },
  };
  const s = map[status] || { cls: 'bg-muted', label: status };
  return <Badge className={s.cls}>{s.label}</Badge>;
};

export const statusOptions = [
  { value: 'pending', label: 'بإنتظار المراجعة' },
  { value: 'completed', label: 'مكتمل' },
  { value: 'completed_manual', label: 'مكتمل يدوياً' },
  { value: 'renewal_completed', label: 'تمديد مكتمل' },
  { value: 'renewal_failed', label: 'فشل التمديد' },
  { value: 'cancelled', label: 'ملغي' },
];

export const CopyButton: React.FC<{ text: string; label: string }> = ({ text, label }) => (
  <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" onClick={(e) => { e.stopPropagation(); navigator.clipboard.writeText(text); showBottomToast(`تم نسخ ${label}`); }}>
    <Copy className="h-3 w-3" />
  </Button>
);

export const SimpleBarChart: React.FC<{ data: { label: string; value: number }[]; color?: string; maxBars?: number }> = ({ data, color = 'bg-primary', maxBars = 10 }) => {
  const sorted = [...data].sort((a, b) => b.value - a.value).slice(0, maxBars);
  const max = Math.max(...sorted.map(d => d.value), 1);
  return (
    <div className="space-y-2">
      {sorted.map((item, i) => (
        <div key={i} className="flex items-center gap-3">
          <span className="text-xs text-muted-foreground w-24 truncate text-right">{item.label}</span>
          <div className="flex-1 h-6 bg-muted/30 rounded-full overflow-hidden">
            <div className={`h-full ${color} rounded-full transition-all duration-700`} style={{ width: `${(item.value / max) * 100}%` }} />
          </div>
          <span className="text-xs font-bold text-foreground w-10 text-left">{item.value}</span>
        </div>
      ))}
    </div>
  );
};

export const alertTypeLabel = (type: string) => {
  const map: Record<string, { label: string; color: string }> = {
    frontend_error: { label: 'خطأ واجهة', color: 'bg-red-600' },
    unhandled_rejection: { label: 'خطأ غير معالج', color: 'bg-red-600' },
    api_error: { label: 'خطأ API', color: 'bg-orange-600' },
    slow_api: { label: 'تأخر API', color: 'bg-yellow-600' },
    network_error: { label: 'خطأ شبكة', color: 'bg-red-600' },
    low_credit: { label: 'رصيد منخفض', color: 'bg-yellow-600' },
    order_failed: { label: 'فشل طلب', color: 'bg-red-600' },
  };
  const m = map[type] || { label: type, color: 'bg-muted' };
  return <Badge className={m.color}>{m.label}</Badge>;
};
