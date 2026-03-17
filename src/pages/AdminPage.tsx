import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import * as XLSX from "xlsx";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import {
  RefreshCw, AlertTriangle, CheckCircle, XCircle, Clock,
  CreditCard, Users, ShoppingCart, Loader2, Shield, LogOut,
  Phone, Eye, Search, FileText, Bell, BarChart3, UserCircle, Mail, Lock, Download, Pencil, Trash2, Plus, PieChart, MapPin, Monitor, Smartphone, Globe, TrendingUp, Activity, ChevronDown, ChevronUp, Copy, User, Key, MessageSquare, Settings
} from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Switch } from "@/components/ui/switch";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;

import CountryPhoneInput, { ALL_COUNTRY_CODES } from '@/components/CountryPhoneInput';
import ChatAnalytics from '@/components/ChatAnalytics';
import ChatbotSettings from '@/components/ChatbotSettings';

interface Order {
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
  // IPTV credentials (populated from subscription)
  iptv_username?: string | null;
  iptv_password?: string | null;
  m3u_url?: string | null;
  subscription_start?: string | null;
  subscription_end?: string | null;
  subscription_id?: string | null;
  plan_id?: string | null;
}

interface Subscription {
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

interface Customer {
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

interface Stats {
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

interface Alert {
  id: string;
  type: string;
  message: string;
  resolved: boolean;
  created_at: string;
  details: any;
}

type Tab = "overview" | "orders" | "customers" | "reports" | "alerts" | "logs" | "chatbot" | "settings";

interface PaymentMethodSetting {
  id: string;
  label: string;
  is_enabled: boolean;
  sort_order: number;
}

/* ── Simple bar chart component ── */
const SimpleBarChart: React.FC<{ data: { label: string; value: number }[]; color?: string; maxBars?: number }> = ({ data, color = "bg-primary", maxBars = 10 }) => {
  const sorted = [...data].sort((a, b) => b.value - a.value).slice(0, maxBars);
  const max = Math.max(...sorted.map(d => d.value), 1);
  return (
    <div className="space-y-2">
      {sorted.map((item, i) => (
        <div key={i} className="flex items-center gap-3">
          <span className="text-xs text-muted-foreground w-24 truncate text-right">{item.label}</span>
          <div className="flex-1 h-6 bg-muted/30 rounded-full overflow-hidden">
            <div
              className={`h-full ${color} rounded-full transition-all duration-700`}
              style={{ width: `${(item.value / max) * 100}%`, animationDelay: `${i * 100}ms` }}
            />
          </div>
          <span className="text-xs font-bold text-foreground w-10 text-left">{item.value}</span>
        </div>
      ))}
    </div>
  );
};

/* ── Copy helper ── */
const CopyButton: React.FC<{ text: string; label: string }> = ({ text, label }) => (
  <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" onClick={(e) => { e.stopPropagation(); navigator.clipboard.writeText(text); toast.success(`تم نسخ ${label}`); }}>
    <Copy className="h-3 w-3" />
  </Button>
);

export default function AdminPage() {
  const [authState, setAuthState] = useState<"loading" | "login" | "signup" | "authenticated">("loading");
  const [isAdmin, setIsAdmin] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  const [tab, setTab] = useState<Tab>("overview");
  const [chatbotSubTab, setChatbotSubTab] = useState<'analytics' | 'settings'>('analytics');
  const [stats, setStats] = useState<Stats | null>(null);
  const [credit, setCredit] = useState<string>("...");
  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [webhookLogs, setWebhookLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [retrying, setRetrying] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [orderFilter, setOrderFilter] = useState<string>("all");
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [editOrderForm, setEditOrderForm] = useState<Record<string, any>>({});
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [editCustomerForm, setEditCustomerForm] = useState<{ name: string; phone: string }>({ name: '', phone: '' });
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ type: 'order' | 'customer'; id: string; label: string } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [approving, setApproving] = useState<string | null>(null);
  const [rejectDialogOrder, setRejectDialogOrder] = useState<Order | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [receiptViewUrl, setReceiptViewUrl] = useState<string | null>(null);
  const [selectedOrderDetail, setSelectedOrderDetail] = useState<Order | null>(null);
  const [autoActivate, setAutoActivate] = useState(false);
  const [autoActivateLoading, setAutoActivateLoading] = useState(false);
  const autoActivateRef = useRef(false);
  const autoApproveTimersRef = useRef<Record<string, number>>({});
  const [paymentMethodsSettings, setPaymentMethodsSettings] = useState<PaymentMethodSetting[]>([]);
  const [pmLoading, setPmLoading] = useState<string | null>(null);
  const [iptvSettings, setIptvSettings] = useState<{ api_url: string; pack_id: string; default_host: string; use_dynamic_host: boolean }>({ api_url: '', pack_id: '', default_host: '', use_dynamic_host: true });
  const [iptvSettingsLoading, setIptvSettingsLoading] = useState(false);
  const [iptvSaving, setIptvSaving] = useState(false);

  // Create dialogs
  const [showCreateOrder, setShowCreateOrder] = useState(false);
  const [createOrderForm, setCreateOrderForm] = useState<Record<string, any>>({
    salla_order_id: '', customer_name: '', customer_phone: '', product_name: '', amount: '',
    duration_months: 1, status: 'pending', username: '', password: '', country_code: '+966'
  });
  const [showCreateCustomer, setShowCreateCustomer] = useState(false);
  const [createCustomerForm, setCreateCustomerForm] = useState<{ name: string; phone: string; country_code: string }>({ name: '', phone: '', country_code: '+966' });
  const [customerSearchLoading, setCustomerSearchLoading] = useState(false);
  const [customerFound, setCustomerFound] = useState<boolean | null>(null);

  // Auth check
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (session?.user) {
        const { data } = await supabase
          .from("user_roles")
          .select("role")
          .eq("user_id", session.user.id)
          .eq("role", "admin");
        
        if (data && data.length > 0) {
          setIsAdmin(true);
          setAuthState("authenticated");
        } else {
          setIsAdmin(false);
          setAuthState("authenticated");
        }
      } else {
        setAuthState("login");
        setIsAdmin(false);
      }
    });

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) setAuthState("login");
    });

    return () => subscription.unsubscribe();
  }, []);

  const getToken = async () => {
    const { data } = await supabase.auth.getSession();
    return data.session?.access_token || "";
  };

  const apiFetch = useCallback(async (action: string, method = "GET", body?: any) => {
    const token = await getToken();
    const url = `${SUPABASE_URL}/functions/v1/admin-api?action=${action}`;
    const res = await fetch(url, {
      method,
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`,
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: "Request failed" }));
      throw new Error(err.error || "Request failed");
    }
    return res.json();
  }, []);

  // Progressive loading: core data first, tab-specific data on demand
  const loadedTabsRef = useRef<Set<string>>(new Set());

  const loadCoreData = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const [statsData, ordersData] = await Promise.all([
        apiFetch("stats"),
        apiFetch("orders"),
      ]);
      setStats(statsData);
      setOrders(ordersData.orders || []);
    } catch (e: any) {
      toast.error("فشل تحميل البيانات: " + e.message);
    } finally {
      setLoading(false);
    }
    // Load credit in background (external API, can be slow)
    apiFetch("credit").then(d => setCredit(d.credit)).catch(() => setCredit("—"));
  }, [isAdmin, apiFetch]);

  const loadTabData = useCallback(async (targetTab: string, force = false) => {
    if (!isAdmin) return;
    if (!force && loadedTabsRef.current.has(targetTab)) return;
    loadedTabsRef.current.add(targetTab);
    try {
      if (targetTab === "customers" && customers.length === 0) {
        const data = await apiFetch("customers");
        setCustomers(data.customers || []);
      } else if (targetTab === "alerts") {
        const data = await apiFetch("alerts");
        setAlerts(data.alerts || []);
      } else if (targetTab === "logs") {
        const data = await apiFetch("webhook_logs");
        setWebhookLogs(data.logs || []);
      }
    } catch (e: any) {
      toast.error("فشل تحميل البيانات: " + e.message);
    }
  }, [isAdmin, apiFetch, customers.length]);

  const loadData = useCallback(async () => {
    loadedTabsRef.current.clear();
    await loadCoreData();
    // Reload current tab's data
    loadTabData(tab, true);
  }, [loadCoreData, loadTabData, tab]);

  useEffect(() => {
    if (isAdmin) loadCoreData();
  }, [isAdmin, loadCoreData]);

  // Lazy-load tab data when switching tabs
  useEffect(() => {
    if (isAdmin) loadTabData(tab);
  }, [isAdmin, tab, loadTabData]);

  // Load auto-activate setting
  useEffect(() => {
    if (!isAdmin) return;
    apiFetch("get_admin_settings").then(data => {
      setAutoActivate(!!data?.auto_activate);
    }).catch(() => {});
  }, [isAdmin, apiFetch]);

  useEffect(() => {
    autoActivateRef.current = autoActivate;

    if (!autoActivate) {
      Object.values(autoApproveTimersRef.current).forEach((timerId) => window.clearTimeout(timerId));
      autoApproveTimersRef.current = {};
    }
  }, [autoActivate]);

  // Load payment methods settings
  useEffect(() => {
    if (!isAdmin) return;
    apiFetch("get_payment_methods").then(data => {
      setPaymentMethodsSettings(data?.methods || []);
    }).catch(() => {});
  }, [isAdmin, apiFetch]);

  // Load IPTV settings
  useEffect(() => {
    if (!isAdmin) return;
    setIptvSettingsLoading(true);
    apiFetch("get_iptv_settings").then(data => {
      if (data?.settings) {
        setIptvSettings({
          api_url: data.settings.api_url || '',
          pack_id: data.settings.pack_id || '',
          default_host: data.settings.default_host || '',
          use_dynamic_host: data.settings.use_dynamic_host !== false,
        });
      }
    }).catch(() => {}).finally(() => setIptvSettingsLoading(false));
  }, [isAdmin, apiFetch]);

  const scheduleAutoApproval = useCallback((order: Order, delayMs: number) => {
    if (!order?.id || order.status !== 'pending' || autoApproveTimersRef.current[order.id]) return;

    autoApproveTimersRef.current[order.id] = window.setTimeout(async () => {
      delete autoApproveTimersRef.current[order.id];

      if (!autoActivateRef.current) return;

      try {
        const result = await apiFetch("approve_order", "POST", { order_id: order.id });
        if (!result?.alreadyCompleted) {
          toast.success(`تم التفعيل التلقائي للطلب ${order.order_number || ''} ✅`);
        }
        await loadData();
      } catch (e: any) {
        toast.error(`فشل التفعيل التلقائي: ${e.message}`);
      }
    }, delayMs);
  }, [apiFetch, loadData]);

  useEffect(() => {
    if (!isAdmin || !autoActivate) return;

    orders
      .filter((order) => order.status === 'pending')
      .forEach((order) => {
        const elapsedMs = Date.now() - new Date(order.created_at).getTime();
        const remainingMs = Math.max(0, 30000 - elapsedMs);
        scheduleAutoApproval(order, remainingMs);
      });
  }, [isAdmin, autoActivate, orders, scheduleAutoApproval]);

  // Realtime: schedule auto-approval for new pending orders after 30 seconds
  useEffect(() => {
    if (!isAdmin || !autoActivate) return;
    const channel = supabase
      .channel('orders-auto-activate')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'orders', filter: 'status=eq.pending' },
        (payload) => {
          const newOrder = payload.new as Order;
          if (newOrder?.id && newOrder.status === 'pending') {
            scheduleAutoApproval(newOrder, 30000);
          }
        }
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [isAdmin, autoActivate, scheduleAutoApproval]);

  useEffect(() => {
    return () => {
      Object.values(autoApproveTimersRef.current).forEach((timerId) => window.clearTimeout(timerId));
    };
  }, []);

  const handleToggleAutoActivate = async (checked: boolean) => {
    setAutoActivateLoading(true);
    try {
      await apiFetch("update_admin_settings", "POST", { auto_activate: checked });
      setAutoActivate(checked);
      toast.success(checked ? "تم تفعيل التفعيل التلقائي بعد 30 ثانية ⚡" : "تم إيقاف التفعيل التلقائي");
    } catch (e: any) {
      toast.error("فشل تحديث الإعداد: " + e.message);
    } finally {
      setAutoActivateLoading(false);
    }
  };

  const handleLogin = async () => {
    setAuthLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
    } catch (e: any) {
      toast.error(e.message || "فشل تسجيل الدخول");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignup = async () => {
    setAuthLoading(true);
    try {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName },
          emailRedirectTo: window.location.origin + "/admin",
        },
      });
      if (error) throw error;
      toast.success("تم إنشاء الحساب! تحقق من بريدك الإلكتروني لتأكيد الحساب ✅");
      setAuthState("login");
    } catch (e: any) {
      toast.error(e.message || "فشل إنشاء الحساب");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setAuthState("login");
    setIsAdmin(false);
  };

  const handleRetry = async (orderId: string) => {
    setRetrying(orderId);
    try {
      await apiFetch("retry", "POST", { order_id: orderId });
      toast.success("تم إعادة المحاولة ✅");
      await loadData();
    } catch {
      toast.error("فشلت إعادة المحاولة");
    } finally {
      setRetrying(null);
    }
  };

  const openEditOrder = (order: Order) => {
    setEditOrderForm({
      salla_order_id: order.salla_order_id,
      customer_name: order.customer_name || '',
      customer_phone: order.customer_phone,
      product_name: order.product_name || '',
      amount: order.amount,
      duration_months: order.duration_months,
      status: order.status,
      error_message: order.error_message || '',
    });
    setEditingOrder(order);
  };

  const handleSaveOrder = async () => {
    if (!editingOrder) return;
    setSaving(true);
    try {
      await apiFetch("update_order", "POST", { order_id: editingOrder.id, ...editOrderForm });
      toast.success("تم تحديث الطلب ✅");
      setEditingOrder(null);
      await loadData();
    } catch (e: any) {
      toast.error("فشل التحديث: " + e.message);
    } finally {
      setSaving(false);
    }
  };

  const openEditCustomer = (customer: Customer) => {
    setEditCustomerForm({ name: customer.name || '', phone: customer.phone });
    setEditingCustomer(customer);
  };

  const handleSaveCustomer = async () => {
    if (!editingCustomer?.id) return;
    setSaving(true);
    try {
      await apiFetch("update_customer", "POST", { customer_id: editingCustomer.id, ...editCustomerForm });
      toast.success("تم تحديث بيانات العميل ✅");
      setEditingCustomer(null);
      setSelectedCustomer(null);
      await loadData();
    } catch (e: any) {
      toast.error("فشل التحديث: " + e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const action = deleteTarget.type === 'order' ? 'delete_order' : 'delete_customer';
      const idKey = deleteTarget.type === 'order' ? 'order_id' : 'customer_id';
      await apiFetch(action, "POST", { [idKey]: deleteTarget.id });
      toast.success("تم الحذف بنجاح ✅");
      setDeleteTarget(null);
      if (deleteTarget.type === 'customer') setSelectedCustomer(null);
      await loadData();
    } catch (e: any) {
      toast.error("فشل الحذف: " + e.message);
    } finally {
      setDeleting(false);
    }
  };

  const handleCreateOrder = async () => {
    if (!createOrderForm.username || !createOrderForm.password) {
      toast.error("اليوزر والباسوورد مطلوبان");
      return;
    }
    if (!createOrderForm.customer_phone || !createOrderForm.salla_order_id) {
      toast.error("رقم الطلب ورقم الجوال مطلوبان");
      return;
    }
    setSaving(true);
    try {
      const fullPhone = createOrderForm.country_code.replace(/^\+/, '') + createOrderForm.customer_phone.replace(/^0+/, '');
      const formData: Record<string, any> = {
        ...createOrderForm,
        customer_phone: fullPhone,
      };
      if (formData.amount === '' || formData.amount === undefined) formData.amount = null;
      await apiFetch("create_order", "POST", formData);
      toast.success("تم إنشاء الطلب بنجاح ✅");
      setShowCreateOrder(false);
      setCreateOrderForm({ salla_order_id: '', customer_name: '', customer_phone: '', product_name: '', amount: '', duration_months: 1, status: 'pending', username: '', password: '', country_code: '+966' });
      setCustomerFound(null);
      await loadData();
    } catch (e: any) {
      toast.error("فشل الإنشاء: " + e.message);
    } finally {
      setSaving(false);
    }
  };

  // Search customer by phone when creating an order
  const searchCustomerByPhone = useCallback(async (phone: string, countryCode: string) => {
    if (!phone || phone.length < 5) {
      setCustomerFound(null);
      return;
    }
    setCustomerSearchLoading(true);
    try {
      const fullPhone = countryCode.replace(/^\+/, '') + phone.replace(/^0+/, '');
      const found = customers.find(c => c.phone === fullPhone || c.phone.includes(phone) || phone.includes(c.phone));
      if (found) {
        setCreateOrderForm(prev => ({ ...prev, customer_name: found.name || '' }));
        setCustomerFound(true);
      } else {
        setCustomerFound(false);
      }
    } finally {
      setCustomerSearchLoading(false);
    }
  }, [customers]);

  const handleOrderPhoneChange = (phone: string) => {
    setCreateOrderForm(prev => ({ ...prev, customer_phone: phone }));
    setCustomerFound(null);
    const timer = setTimeout(() => searchCustomerByPhone(phone, createOrderForm.country_code), 500);
    return () => clearTimeout(timer);
  };

  // Inline status change for orders
  const handleQuickStatusChange = async (orderId: string, newStatus: string) => {
    try {
      await apiFetch("update_order", "POST", { order_id: orderId, status: newStatus });
      toast.success("تم تحديث الحالة ✅");
      await loadData();
    } catch (e: any) {
      toast.error("فشل التحديث: " + e.message);
    }
  };

  const handleApproveOrder = async (orderId: string) => {
    setApproving(orderId);
    try {
      const result = await apiFetch("approve_order", "POST", { order_id: orderId });
      toast.success(`تم تفعيل الاشتراك بنجاح ✅ ${result.isRenewal ? '(تجديد)' : '(جديد)'}`);
      await loadData();
    } catch (e: any) {
      toast.error("فشل التفعيل: " + e.message);
    } finally {
      setApproving(null);
    }
  };

  const handleRejectOrder = async () => {
    if (!rejectDialogOrder) return;
    setSaving(true);
    try {
      await apiFetch("reject_order", "POST", { order_id: rejectDialogOrder.id, reason: rejectReason || 'لم يتم التحقق من الدفع' });
      toast.success("تم رفض الطلب ✅");
      setRejectDialogOrder(null);
      setRejectReason('');
      await loadData();
    } catch (e: any) {
      toast.error("فشل الرفض: " + e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleCreateCustomer = async () => {
    setSaving(true);
    try {
      const fullPhone = createCustomerForm.country_code.replace(/^\+/, '') + createCustomerForm.phone.replace(/^0+/, '');
      await apiFetch("create_customer", "POST", { name: createCustomerForm.name, phone: fullPhone });
      toast.success("تم إضافة العميل بنجاح ✅");
      setShowCreateCustomer(false);
      setCreateCustomerForm({ name: '', phone: '', country_code: '+966' });
      await loadData();
    } catch (e: any) {
      toast.error("فشل الإضافة: " + e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleResolveAlert = async (alertId: string) => {
    try {
      await apiFetch("resolve_alert", "POST", { alert_id: alertId });
      toast.success("تم حل التنبيه ✅");
      await loadData();
    } catch {
      toast.error("فشل تحديث التنبيه");
    }
  };

  const handleTogglePaymentMethod = async (methodId: string, isEnabled: boolean) => {
    setPmLoading(methodId);
    try {
      await apiFetch("update_payment_method", "POST", { method_id: methodId, is_enabled: isEnabled });
      setPaymentMethodsSettings(prev => prev.map(m => m.id === methodId ? { ...m, is_enabled: isEnabled } : m));
      toast.success(isEnabled ? "تم تفعيل وسيلة الدفع ✅" : "تم تعطيل وسيلة الدفع");
    } catch (e: any) {
      toast.error("فشل التحديث: " + e.message);
    } finally {
      setPmLoading(null);
    }
  };

  const handleSaveIptvSettings = async () => {
    setIptvSaving(true);
    try {
      await apiFetch("update_iptv_settings", "POST", iptvSettings);
      toast.success("تم حفظ إعدادات IPTV ✅");
    } catch (e: any) {
      toast.error("فشل الحفظ: " + e.message);
    } finally {
      setIptvSaving(false);
    }
  };

  const paymentMethodLabel = (method: string | null) => {
    const m: Record<string, string> = { bank_transfer: "تحويل بنكي", tamara: "تمارا", tabby: "تابي", apple_pay: "Apple Pay", mada: "مدى", visa: "فيزا" };
    return m[method || ''] || method || "—";
  };

  const formatDate = (d: string) => new Date(d).toLocaleDateString("ar-SA", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

  const statusBadge = (status: string) => {
    const map: Record<string, { cls: string; label: string }> = {
      completed: { cls: "bg-emerald-600 hover:bg-emerald-700", label: "مكتمل" },
      active: { cls: "bg-emerald-600 hover:bg-emerald-700", label: "نشط" },
      pending: { cls: "bg-yellow-600 hover:bg-yellow-700", label: "بإنتظار المراجعة" },
      failed: { cls: "bg-red-600 hover:bg-red-700", label: "فشل" },
      cancelled: { cls: "bg-muted text-muted-foreground", label: "ملغي" },
      expired: { cls: "bg-muted text-muted-foreground", label: "منتهي" },
    };
    const s = map[status] || { cls: "bg-muted", label: status };
    return <Badge className={s.cls}>{s.label}</Badge>;
  };

  const statusOptions = [
    { value: "pending", label: "بإنتظار المراجعة" },
    { value: "completed", label: "مكتمل" },
    { value: "cancelled", label: "ملغي" },
  ];

  // Webhook log description in Arabic
  const getWebhookDescription = (log: any) => {
    const eventType = log.event_type || '';
    const payload = log.payload || {};
    const orderId = payload?.data?.id || payload?.order_id || '';
    const orderRef = payload?.data?.reference_id || payload?.data?.reference || '';

    const eventDescriptions: Record<string, string> = {
      'order.created': `تم استلام طلب جديد${orderRef ? ` رقم ${orderRef}` : ''}${orderId ? ` (ID: ${orderId})` : ''}`,
      'order.updated': `تم تحديث حالة الطلب${orderRef ? ` رقم ${orderRef}` : ''}`,
      'order.completed': `تم إكمال الطلب${orderRef ? ` رقم ${orderRef}` : ''} بنجاح`,
      'order.cancelled': `تم إلغاء الطلب${orderRef ? ` رقم ${orderRef}` : ''}`,
      'order.refunded': `تم استرجاع مبلغ الطلب${orderRef ? ` رقم ${orderRef}` : ''}`,
      'order.payment.updated': `تم تحديث حالة الدفع للطلب${orderRef ? ` رقم ${orderRef}` : ''}`,
      'customer.created': `تم تسجيل عميل جديد`,
      'customer.updated': `تم تحديث بيانات عميل`,
    };

    if (eventDescriptions[eventType]) return eventDescriptions[eventType];
    if (eventType.startsWith('order.')) return `حدث متعلق بالطلبات: ${eventType}`;
    if (eventType.startsWith('customer.')) return `حدث متعلق بالعملاء: ${eventType}`;
    return `حدث: ${eventType || 'غير معروف'}`;
  };

  const filteredOrders = orders.filter(o => {
    const matchesFilter = orderFilter === "all" || o.status === orderFilter;
    const q = searchQuery.toLowerCase();
    const matchesSearch = !searchQuery || 
      o.customer_name?.toLowerCase().includes(q) ||
      o.customer_phone?.includes(searchQuery) ||
      o.salla_order_id?.includes(searchQuery) ||
      o.order_number?.toLowerCase().includes(q);
    return matchesFilter && matchesSearch;
  });

  const filteredCustomers = customers.filter(c => {
    if (!searchQuery) return true;
    return c.phone.includes(searchQuery) ||
      c.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.customer_id?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.subscriptions.some(s => s.username?.includes(searchQuery));
  });

  const exportOrdersToExcel = () => {
    if (filteredOrders.length === 0) { toast.error("لا توجد طلبات للتصدير"); return; }
    const rows = filteredOrders.map((order) => ({
      "رقم الطلب": order.salla_order_id, "اسم العميل": order.customer_name || "-",
      "رقم الجوال": order.customer_phone, "اسم المنتج": order.product_name || "-",
      "المبلغ": order.amount, "العملة": "SAR", "المدة بالأشهر": order.duration_months,
      "الحالة": order.status, "رسالة الخطأ": order.error_message || "",
      "تاريخ الإنشاء": order.created_at, "آخر تحديث": order.updated_at,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Orders");
    XLSX.writeFile(wb, `orders-${new Date().toISOString().slice(0, 10)}.xlsx`);
    toast.success("تم تصدير الطلبات بنجاح ✅");
  };

  const exportCustomersToExcel = () => {
    if (filteredCustomers.length === 0) { toast.error("لا توجد بيانات عملاء للتصدير"); return; }
    const rows: Record<string, string | number>[] = [];
    for (const customer of filteredCustomers) {
      if (!customer.subscriptions.length) {
        rows.push({ "معرّف العميل": customer.customer_id || "", "اسم العميل": customer.name || "بدون اسم", "رقم الجوال": customer.phone, "نوع الجهاز": customer.device_type || "", "نظام التشغيل": customer.device_os || "", "الدولة": customer.country || "", "المدينة": customer.city || "", "عنوان IP": customer.ip_address || "", "الحالة": "بدون اشتراك", "تاريخ التسجيل": customer.created_at || "", "آخر نشاط": customer.updated_at || "" });
        continue;
      }
      for (const sub of customer.subscriptions) {
        rows.push({ "معرّف العميل": customer.customer_id || "", "اسم العميل": customer.name || "بدون اسم", "رقم الجوال": customer.phone, "نوع الجهاز": customer.device_type || "", "نظام التشغيل": customer.device_os || "", "الدولة": customer.country || "", "المدينة": customer.city || "", "عنوان IP": customer.ip_address || "", "الحالة": sub.status, "اسم المستخدم": sub.username || "", "كلمة المرور": sub.password || "", "Host": sub.host || "", "M3U": sub.m3u_link || "", "اسم الباقة": sub.package_name || "", "مدة الاشتراك": sub.duration_months, "تاريخ التفعيل": sub.activated_at || "", "تاريخ الانتهاء": sub.expires_at || "", "تاريخ التسجيل": customer.created_at || "", "آخر نشاط": customer.updated_at || "" });
      }
    }
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Customers");
    XLSX.writeFile(wb, `customers-${new Date().toISOString().slice(0, 10)}.xlsx`);
    toast.success("تم تصدير العملاء بنجاح ✅");
  };

  // Alert type labels for display
  const alertTypeLabel = (type: string) => {
    const map: Record<string, { label: string; color: string }> = {
      frontend_error: { label: "خطأ واجهة", color: "bg-red-600" },
      unhandled_rejection: { label: "خطأ غير معالج", color: "bg-red-600" },
      api_error: { label: "خطأ API", color: "bg-orange-600" },
      slow_api: { label: "تأخر API", color: "bg-yellow-600" },
      network_error: { label: "خطأ شبكة", color: "bg-red-600" },
      low_credit: { label: "رصيد منخفض", color: "bg-yellow-600" },
      order_failed: { label: "فشل طلب", color: "bg-red-600" },
    };
    const m = map[type] || { label: type, color: "bg-muted" };
    return <Badge className={m.color}>{m.label}</Badge>;
  };

  // ─── Loading State ───
  if (authState === "loading") {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  // ─── Login / Signup Form ───
  if (authState === "login" || authState === "signup") {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4" dir="rtl">
        <Card className="w-full max-w-md border-border/50 bg-card/90 backdrop-blur-sm shadow-2xl">
          <CardHeader className="text-center space-y-4">
            <div className="mx-auto w-20 h-20 rounded-2xl bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center border border-primary/20">
              <Shield className="h-10 w-10 text-primary" />
            </div>
            <div>
              <CardTitle className="text-2xl font-bold">لوحة التحكم</CardTitle>
              <p className="text-muted-foreground text-sm mt-1">
                {authState === "login" ? "سجّل دخولك للوصول للوحة التحكم" : "أنشئ حساب جديد"}
              </p>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {authState === "signup" && (
              <div className="space-y-2">
                <label className="text-sm text-muted-foreground flex items-center gap-2">
                  <UserCircle className="h-4 w-4" /> الاسم الكامل
                </label>
                <Input type="text" placeholder="أدخل اسمك" value={fullName} onChange={e => setFullName(e.target.value)} />
              </div>
            )}
            <div className="space-y-2">
              <label className="text-sm text-muted-foreground flex items-center gap-2">
                <Mail className="h-4 w-4" /> البريد الإلكتروني
              </label>
              <Input type="email" placeholder="admin@example.com" value={email} onChange={e => setEmail(e.target.value)} dir="ltr" />
            </div>
            <div className="space-y-2">
              <label className="text-sm text-muted-foreground flex items-center gap-2">
                <Lock className="h-4 w-4" /> كلمة المرور
              </label>
              <Input type="password" placeholder="••••••••" value={password} onChange={e => setPassword(e.target.value)} dir="ltr" />
            </div>
            <Button className="w-full h-12 text-base font-semibold" onClick={authState === "login" ? handleLogin : handleSignup} disabled={authLoading}>
              {authLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : authState === "login" ? "تسجيل الدخول" : "إنشاء حساب"}
            </Button>
            <div className="text-center">
              <Button variant="link" className="text-sm text-muted-foreground" onClick={() => setAuthState(authState === "login" ? "signup" : "login")}>
                {authState === "login" ? "ليس لديك حساب؟ أنشئ واحداً" : "لديك حساب؟ سجّل دخولك"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // ─── Not Admin ───
  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4" dir="rtl">
        <Card className="w-full max-w-sm border-border/50 bg-card/80 text-center">
          <CardContent className="py-12 space-y-4">
            <XCircle className="h-16 w-16 mx-auto text-destructive" />
            <h2 className="text-xl font-bold">غير مصرح</h2>
            <p className="text-muted-foreground text-sm">هذا الحساب ليس لديه صلاحيات المدير</p>
            <Button variant="outline" onClick={handleLogout}>
              <LogOut className="h-4 w-4 ml-2" /> تسجيل الخروج
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // ─── Admin Dashboard ───
  const tabs: { id: Tab; label: string; icon: any }[] = [
    { id: "overview", label: "نظرة عامة", icon: BarChart3 },
    { id: "orders", label: "طلبات العملاء", icon: ShoppingCart },
    { id: "customers", label: "العملاء", icon: Users },
    { id: "reports", label: "التقارير", icon: PieChart },
    { id: "chatbot", label: "الشاتبوت", icon: MessageSquare },
    { id: "alerts", label: "التنبيهات", icon: Bell },
    { id: "logs", label: "السجلات", icon: FileText },
    { id: "settings", label: "الإعدادات", icon: Settings },
  ];

  const unresolvedAlerts = alerts.filter(a => !a.resolved);

  return (
    <div className="min-h-screen bg-background text-foreground" dir="rtl">
      {/* Header */}
      <div className="border-b border-border/50 bg-card/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="container mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center">
              <Shield className="h-5 w-5 text-primary" />
            </div>
            <h1 className="font-bold text-lg">لوحة التحكم</h1>
            {unresolvedAlerts.length > 0 && (
              <Badge className="bg-red-600 animate-pulse">{unresolvedAlerts.length} تنبيه</Badge>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={loadData} disabled={loading}>
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            </Button>
            <Button variant="ghost" size="sm" onClick={handleLogout}>
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-6 space-y-6">
        {/* Stats Cards */}
        {stats && (
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            {[
              { icon: CreditCard, label: "رصيد الموزع", value: credit, color: "text-emerald-400", bg: "from-emerald-500/10 to-emerald-500/5" },
              { icon: ShoppingCart, label: "إجمالي الطلبات", value: stats.orders.total, color: "text-blue-400", bg: "from-blue-500/10 to-blue-500/5" },
              { icon: CheckCircle, label: "مكتملة", value: stats.orders.completed, color: "text-emerald-400", bg: "from-emerald-500/10 to-emerald-500/5" },
              { icon: Users, label: "العملاء المسجلين", value: stats.customers_count || customers.length, color: "text-primary", bg: "from-primary/10 to-primary/5" },
              { icon: AlertTriangle, label: "تنبيهات", value: stats.unresolved_alerts, color: "text-yellow-400", bg: "from-yellow-500/10 to-yellow-500/5" },
            ].map(({ icon: Icon, label, value, color, bg }) => (
              <Card key={label} className="border-border/30 bg-gradient-to-br overflow-hidden relative">
                <div className={`absolute inset-0 bg-gradient-to-br ${bg}`} />
                <CardContent className="p-4 text-center relative">
                  <Icon className={`h-5 w-5 mx-auto mb-2 ${color}`} />
                  <p className="text-2xl font-bold">{value}</p>
                  <p className="text-xs text-muted-foreground mt-1">{label}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Quick Status */}
        {stats && (
          <div className="flex flex-wrap gap-4 text-sm px-1">
            <span className="flex items-center gap-1.5"><CheckCircle className="h-4 w-4 text-emerald-400" /> {stats.orders.completed} مكتمل</span>
            <span className="flex items-center gap-1.5"><Clock className="h-4 w-4 text-yellow-400" /> {stats.orders.pending} بإنتظار المراجعة</span>
            <span className="flex items-center gap-1.5"><XCircle className="h-4 w-4 text-red-400" /> {stats.orders.failed} فاشل</span>
            <span className="flex items-center gap-1.5"><Users className="h-4 w-4 text-primary" /> {customers.length} عميل</span>
          </div>
        )}

        {/* Tabs */}
        <div className="flex gap-1 overflow-x-auto pb-1">
          {tabs.map(t => (
            <Button
              key={t.id}
              variant={tab === t.id ? "default" : "ghost"}
              size="sm"
              onClick={() => { setTab(t.id); setSelectedCustomer(null); }}
              className="gap-2 shrink-0"
            >
              <t.icon className="h-4 w-4" />
              {t.label}
              {t.id === "alerts" && unresolvedAlerts.length > 0 && (
                <span className="w-5 h-5 rounded-full bg-red-600 text-[10px] flex items-center justify-center">{unresolvedAlerts.length}</span>
              )}
            </Button>
          ))}
        </div>

        {/* Search */}
        {(tab === "orders" || tab === "customers") && (
          <div className="relative">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder={tab === "orders" ? "ابحث بالاسم أو الرقم أو رقم الطلب..." : "ابحث بالمعرّف أو رقم الجوال أو اسم المستخدم..."}
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="pr-10"
              dir="auto"
            />
          </div>
        )}

        {/* ═══ OVERVIEW ═══ */}
        {tab === "overview" && (
          <div className="space-y-6">
            <Card className="border-border/30 bg-card/80 overflow-hidden">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <ShoppingCart className="h-4 w-4 text-primary" /> آخر الطلبات
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="text-right">الطلب</TableHead>
                        <TableHead className="text-right">العميل</TableHead>
                        <TableHead className="text-right">المبلغ</TableHead>
                        <TableHead className="text-right">الحالة</TableHead>
                        <TableHead className="text-right">التاريخ</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {orders.slice(0, 5).map(order => (
                        <TableRow key={order.id}>
                          <TableCell className="font-mono text-xs">{order.salla_order_id}</TableCell>
                          <TableCell>
                            <div className="text-sm">{order.customer_name || "-"}</div>
                            <div className="text-xs text-muted-foreground" dir="ltr">{order.customer_phone}</div>
                          </TableCell>
                          <TableCell>{order.amount} ر.س</TableCell>
                          <TableCell>{statusBadge(order.status)}</TableCell>
                          <TableCell className="text-xs">{formatDate(order.created_at)}</TableCell>
                        </TableRow>
                      ))}
                      {orders.length === 0 && (
                        <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-8">لا توجد طلبات</TableCell></TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>

            {unresolvedAlerts.length > 0 && (
              <Card className="border-yellow-600/20 bg-card/80">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-yellow-400" /> تنبيهات غير محلولة
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {unresolvedAlerts.slice(0, 3).map(alert => (
                    <div key={alert.id} className="flex items-start gap-3 p-3 rounded-lg bg-yellow-500/5 border border-yellow-600/10">
                      <AlertTriangle className="h-4 w-4 text-yellow-400 mt-0.5 shrink-0" />
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">{alertTypeLabel(alert.type)}</div>
                        <p className="text-sm">{alert.message}</p>
                        <p className="text-xs text-muted-foreground mt-1">{formatDate(alert.created_at)}</p>
                      </div>
                      <Button variant="ghost" size="sm" onClick={() => handleResolveAlert(alert.id)} className="text-xs shrink-0">
                        <CheckCircle className="h-3 w-3 ml-1" /> حل
                      </Button>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
          </div>
        )}

        {/* ═══ ORDERS ═══ */}
        {tab === "orders" && (
          <div className="space-y-4">
            {/* Auto-activate switch */}
            <div className="flex items-center justify-between p-3 rounded-lg border border-border/30 bg-card/80">
              <div className="flex items-center gap-3">
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${autoActivate ? 'bg-emerald-500/10' : 'bg-muted/30'}`}>
                  <Activity className={`h-4 w-4 ${autoActivate ? 'text-emerald-500' : 'text-muted-foreground'}`} />
                </div>
                <div>
                  <p className="text-sm font-semibold">التفعيل التلقائي</p>
                  <p className="text-xs text-muted-foreground">
                    {autoActivate ? "الطلبات الجديدة تُفعّل تلقائياً بعد 30 ثانية" : "الطلبات تنتظر المراجعة اليدوية"}
                  </p>
                </div>
              </div>
              <Switch
                checked={autoActivate}
                onCheckedChange={handleToggleAutoActivate}
                disabled={autoActivateLoading}
              />
            </div>

            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex gap-2 flex-wrap">
                {[
                  { id: "all", label: "الكل" },
                  { id: "completed", label: "مكتمل" },
                  { id: "pending", label: "بإنتظار المراجعة" },
                  { id: "cancelled", label: "ملغي" },
                ].map(f => (
                  <Button key={f.id} variant={orderFilter === f.id ? "default" : "outline"} size="sm" onClick={() => setOrderFilter(f.id)}>
                    {f.label}
                  </Button>
                ))}
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" className="gap-2" onClick={() => setShowCreateOrder(true)}>
                  <Plus className="h-4 w-4" /> إضافة طلب
                </Button>
                <Button variant="outline" size="sm" className="gap-2" onClick={exportOrdersToExcel}>
                  <Download className="h-4 w-4" /> تصدير Excel
                </Button>
              </div>
            </div>

            <Card className="border-border/30 bg-card/80 overflow-hidden">
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="text-right">رقم الطلب</TableHead>
                        <TableHead className="text-right">العميل</TableHead>
                        <TableHead className="text-right">الباقة</TableHead>
                        <TableHead className="text-right">المبلغ</TableHead>
                        <TableHead className="text-right">وسيلة الدفع</TableHead>
                        <TableHead className="text-right">الحالة</TableHead>
                        <TableHead className="text-right">التاريخ</TableHead>
                        <TableHead></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredOrders.map(order => (
                        <TableRow key={order.id} className={`cursor-pointer hover:bg-muted/30 ${order.status === "failed" ? "bg-red-500/5" : order.status === "pending" && order.receipt_url ? "bg-yellow-500/5" : ""}`} onClick={() => setSelectedOrderDetail(order)}>
                          <TableCell>
                            <div className="font-mono text-xs font-bold text-primary">{order.order_number || '-'}</div>
                            {order.salla_order_id && <div className="font-mono text-[10px] text-muted-foreground">{order.salla_order_id}</div>}
                          </TableCell>
                          <TableCell>
                            <div className="text-sm font-medium">{order.customer_name || "-"}</div>
                            <div className="text-xs text-muted-foreground" dir="ltr">{order.customer_phone}</div>
                          </TableCell>
                          <TableCell>
                            <div className="text-sm">{order.product_name || "-"}</div>
                            <div className="text-xs text-muted-foreground">{order.duration_months} شهر</div>
                          </TableCell>
                          <TableCell>{order.amount != null ? `${order.amount} ر.س` : '-'}</TableCell>
                          <TableCell>
                            <span className="text-xs">{paymentMethodLabel(order.payment_method)}</span>
                          </TableCell>
                          <TableCell>{statusBadge(order.status)}</TableCell>
                          <TableCell className="text-xs whitespace-nowrap">{formatDate(order.created_at)}</TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1">
                              {/* Status dropdown */}
                              <Select
                                value={order.status}
                                onValueChange={async (val) => {
                                  if (val === order.status) return;
                                  if (val === "completed") {
                                    await handleApproveOrder(order.id);
                                  } else if (val === "cancelled") {
                                    setRejectDialogOrder(order);
                                  } else {
                                    await handleQuickStatusChange(order.id, val);
                                  }
                                }}
                              >
                                <SelectTrigger className="h-7 w-[130px] text-xs">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {statusOptions.map(opt => (
                                    <SelectItem key={opt.value} value={opt.value} className="text-xs">
                                      {opt.label}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                              {approving === order.id && <Loader2 className="h-3 w-3 animate-spin text-primary" />}
                              <Button size="sm" variant="ghost" onClick={() => openEditOrder(order)} className="h-7 w-7 p-0">
                                <Pencil className="h-3 w-3" />
                              </Button>
                              <Button size="sm" variant="ghost" onClick={() => setDeleteTarget({ type: 'order', id: order.id, label: order.order_number || order.salla_order_id })} className="h-7 w-7 p-0 text-destructive hover:text-destructive">
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                      {filteredOrders.length === 0 && (
                        <TableRow><TableCell colSpan={8} className="text-center text-muted-foreground py-8">لا توجد طلبات</TableCell></TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* ═══ CUSTOMERS ═══ */}
        {tab === "customers" && !selectedCustomer && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <p className="text-sm text-muted-foreground">{filteredCustomers.length} عميل</p>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" className="gap-2" onClick={() => setShowCreateCustomer(true)}>
                  <Plus className="h-4 w-4" /> إضافة عميل
                </Button>
                <Button variant="outline" size="sm" className="gap-2" onClick={exportCustomersToExcel}>
                  <Download className="h-4 w-4" /> تصدير Excel
                </Button>
              </div>
            </div>

            <div className="grid gap-3">
              {filteredCustomers.map(customer => (
                <Card
                  key={customer.phone}
                  className="border-border/30 bg-card/80 hover:bg-card/90 cursor-pointer transition-colors"
                  onClick={() => setSelectedCustomer(customer)}
                >
                  <CardContent className="p-4 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                        <UserCircle className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold">{customer.name || 'بدون اسم'}</p>
                          {customer.customer_id && (
                            <span className="font-mono text-[10px] text-primary bg-primary/10 px-1.5 py-0.5 rounded">{customer.customer_id}</span>
                          )}
                        </div>
                        <p className="font-mono text-xs text-muted-foreground" dir="ltr">{customer.phone}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                          {customer.device_os && <span className="text-[10px] text-muted-foreground/70">{customer.device_os}</span>}
                          {customer.device_type && <span className="text-[10px] text-muted-foreground/70">• {customer.device_type}</span>}
                          {customer.country && <span className="text-[10px] text-muted-foreground/70">• {customer.country}</span>}
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      {customer.active_subs > 0 ? (
                        <Badge className="bg-emerald-600">نشط ({customer.active_subs})</Badge>
                      ) : customer.total_subs > 0 ? (
                        <Badge variant="secondary">غير نشط</Badge>
                      ) : (
                        <Badge variant="outline" className="text-muted-foreground">جديد</Badge>
                      )}
                      <Eye className="h-4 w-4 text-muted-foreground" />
                    </div>
                  </CardContent>
                </Card>
              ))}
              {filteredCustomers.length === 0 && (
                <Card className="border-border/30 bg-card/80 text-center py-12">
                  <CardContent>
                    <Users className="h-12 w-12 mx-auto text-muted-foreground/30 mb-3" />
                    <p className="text-muted-foreground">لا يوجد عملاء</p>
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        )}

        {/* ═══ CUSTOMER DETAIL ═══ */}
        {tab === "customers" && selectedCustomer && (
          <div className="space-y-4">
            <Button variant="ghost" size="sm" onClick={() => setSelectedCustomer(null)} className="gap-2">
              ← رجوع
            </Button>
            <Card className="border-border/30 bg-card/80">
              <CardHeader>
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center">
                    <UserCircle className="h-7 w-7 text-primary" />
                  </div>
                  <div className="flex-1">
                    <CardTitle>{selectedCustomer.name || 'بدون اسم'}</CardTitle>
                    {selectedCustomer.customer_id && (
                      <div className="flex items-center gap-1 mt-1">
                        <span className="font-mono text-xs text-primary bg-primary/10 px-2 py-0.5 rounded">{selectedCustomer.customer_id}</span>
                        <CopyButton text={selectedCustomer.customer_id} label="معرّف العميل" />
                      </div>
                    )}
                    <p className="font-mono text-sm text-muted-foreground mt-1" dir="ltr">{selectedCustomer.phone}</p>
                    <p className="text-xs text-muted-foreground">
                      {selectedCustomer.total_subs} اشتراك • {selectedCustomer.active_subs} نشط
                    </p>
                  </div>
                  {selectedCustomer.id && (
                    <div className="flex gap-1">
                      <Button variant="outline" size="sm" className="gap-1" onClick={() => openEditCustomer(selectedCustomer)}>
                        <Pencil className="h-3 w-3" /> تعديل
                      </Button>
                      <Button variant="outline" size="sm" className="gap-1 text-destructive hover:text-destructive" onClick={() => setDeleteTarget({ type: 'customer', id: selectedCustomer.id!, label: selectedCustomer.name || selectedCustomer.phone })}>
                        <Trash2 className="h-3 w-3" /> حذف
                      </Button>
                    </div>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-2">
                <p className="text-xs font-semibold text-muted-foreground mb-2">معلومات الجهاز</p>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  {[
                    { label: "نوع الجهاز", value: selectedCustomer.device_type },
                    { label: "نظام التشغيل", value: selectedCustomer.device_os },
                    { label: "الدولة", value: selectedCustomer.country },
                    { label: "المدينة", value: selectedCustomer.city },
                    { label: "عنوان IP", value: selectedCustomer.ip_address },
                    { label: "تاريخ التسجيل", value: selectedCustomer.created_at ? formatDate(selectedCustomer.created_at) : null },
                    { label: "آخر نشاط", value: selectedCustomer.updated_at ? formatDate(selectedCustomer.updated_at) : null },
                  ].filter(i => i.value).map(({ label, value }) => (
                    <div key={label} className="p-2 rounded bg-muted/30">
                      <span className="text-xs text-muted-foreground block">{label}</span>
                      <span className="text-xs font-mono" dir="ltr">{value}</span>
                    </div>
                  ))}
                </div>
                {selectedCustomer.user_agent && (
                  <div className="p-2 rounded bg-muted/30 mt-2">
                    <span className="text-xs text-muted-foreground block">User Agent</span>
                    <span className="text-[10px] font-mono break-all text-muted-foreground/80" dir="ltr">{selectedCustomer.user_agent}</span>
                  </div>
                )}
              </CardContent>
            </Card>

            {selectedCustomer.subscriptions.length === 0 ? (
              <Card className="border-border/30 bg-card/80 text-center py-8">
                <CardContent><p className="text-muted-foreground">لا توجد اشتراكات لهذا العميل</p></CardContent>
              </Card>
            ) : selectedCustomer.subscriptions.map(sub => (
              <Card key={sub.id} className="border-border/30 bg-card/80">
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold">{sub.package_name}</h3>
                    {statusBadge(sub.status)}
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    {[
                      { label: "اسم المستخدم", value: sub.username, copyable: true },
                      { label: "كلمة المرور", value: sub.password, copyable: true },
                      { label: "السيرفر", value: sub.host, copyable: false },
                      { label: "المدة", value: `${sub.duration_months} شهر`, copyable: false },
                      { label: "تاريخ التفعيل", value: sub.activated_at ? formatDate(sub.activated_at) : "-", copyable: false },
                      { label: "تاريخ الانتهاء", value: sub.expires_at ? formatDate(sub.expires_at) : "-", copyable: false },
                    ].map(({ label, value, copyable }) => (
                      <div key={label} className="p-2 rounded bg-muted/30 flex items-center justify-between">
                        <div>
                          <span className="text-xs text-muted-foreground block">{label}</span>
                          <span className="font-mono text-xs" dir="ltr">{value || "-"}</span>
                        </div>
                        {copyable && value && value !== "-" && <CopyButton text={value} label={label} />}
                      </div>
                    ))}
                  </div>
                  {sub.m3u_link && (
                    <div className="p-2 rounded bg-muted/30 flex items-center justify-between">
                      <div className="min-w-0 flex-1">
                        <span className="text-xs text-muted-foreground block mb-1">رابط M3U</span>
                        <span className="font-mono text-xs break-all" dir="ltr">{sub.m3u_link}</span>
                      </div>
                      <CopyButton text={sub.m3u_link} label="رابط M3U" />
                    </div>
                  )}
                  {sub.iptv_sub_id && (
                    <div className="p-2 rounded bg-muted/30">
                      <span className="text-xs text-muted-foreground block">IPTV ID</span>
                      <span className="font-mono text-xs" dir="ltr">{sub.iptv_sub_id}</span>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* ═══ REPORTS ═══ */}
        {tab === "reports" && (
          <div className="space-y-6">
            {/* Summary Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <Card className="border-border/30 bg-gradient-to-br from-blue-500/10 to-blue-500/5">
                <CardContent className="p-4 text-center">
                  <Users className="h-5 w-5 mx-auto mb-2 text-blue-400" />
                  <p className="text-2xl font-bold">{stats?.customers_count || customers.length}</p>
                  <p className="text-xs text-muted-foreground mt-1">إجمالي العملاء المسجلين</p>
                </CardContent>
              </Card>
              <Card className="border-border/30 bg-gradient-to-br from-emerald-500/10 to-emerald-500/5">
                <CardContent className="p-4 text-center">
                  <Activity className="h-5 w-5 mx-auto mb-2 text-emerald-400" />
                  <p className="text-2xl font-bold">{stats?.subscriptions.active || 0}</p>
                  <p className="text-xs text-muted-foreground mt-1">اشتراكات نشطة</p>
                </CardContent>
              </Card>
              <Card className="border-border/30 bg-gradient-to-br from-primary/10 to-primary/5">
                <CardContent className="p-4 text-center">
                  <TrendingUp className="h-5 w-5 mx-auto mb-2 text-primary" />
                  <p className="text-2xl font-bold">{stats?.orders.completed || 0}</p>
                  <p className="text-xs text-muted-foreground mt-1">طلبات مكتملة</p>
                </CardContent>
              </Card>
              <Card className="border-border/30 bg-gradient-to-br from-yellow-500/10 to-yellow-500/5">
                <CardContent className="p-4 text-center">
                  <AlertTriangle className="h-5 w-5 mx-auto mb-2 text-yellow-400" />
                  <p className="text-2xl font-bold">{stats?.orders.failed || 0}</p>
                  <p className="text-xs text-muted-foreground mt-1">طلبات فاشلة</p>
                </CardContent>
              </Card>
            </div>

            {/* Orders Distribution */}
            <Card className="border-border/30 bg-card/80">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <PieChart className="h-4 w-4 text-primary" /> توزيع حالات الطلبات
                </CardTitle>
              </CardHeader>
              <CardContent>
                <SimpleBarChart
                  data={[
                    { label: "مكتمل", value: stats?.orders.completed || 0 },
                    { label: "بإنتظار المراجعة", value: stats?.orders.pending || 0 },
                    { label: "فاشل", value: stats?.orders.failed || 0 },
                  ]}
                  color="bg-primary"
                />
              </CardContent>
            </Card>

            {/* Device Types */}
            {stats?.analytics?.devices && Object.keys(stats.analytics.devices).length > 0 && (
              <Card className="border-border/30 bg-card/80">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Monitor className="h-4 w-4 text-primary" /> أنواع الأجهزة
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <SimpleBarChart
                    data={Object.entries(stats.analytics.devices).map(([label, value]) => ({ label, value }))}
                    color="bg-blue-500"
                  />
                </CardContent>
              </Card>
            )}

            {/* Countries */}
            {stats?.analytics?.countries && Object.keys(stats.analytics.countries).length > 0 && (
              <Card className="border-border/30 bg-card/80">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Globe className="h-4 w-4 text-primary" /> التوزيع الجغرافي (الدول)
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <SimpleBarChart
                    data={Object.entries(stats.analytics.countries).map(([label, value]) => ({ label, value }))}
                    color="bg-emerald-500"
                  />
                </CardContent>
              </Card>
            )}

            {/* Cities */}
            {stats?.analytics?.cities && Object.keys(stats.analytics.cities).length > 0 && (
              <Card className="border-border/30 bg-card/80">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-primary" /> التوزيع الجغرافي (المدن)
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <SimpleBarChart
                    data={Object.entries(stats.analytics.cities).map(([label, value]) => ({ label, value }))}
                    color="bg-yellow-500"
                  />
                </CardContent>
              </Card>
            )}

            {/* Daily Registrations */}
            {stats?.analytics?.daily_registrations && Object.keys(stats.analytics.daily_registrations).length > 0 && (
              <Card className="border-border/30 bg-card/80">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <TrendingUp className="h-4 w-4 text-primary" /> التسجيلات اليومية
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <SimpleBarChart
                    data={Object.entries(stats.analytics.daily_registrations)
                      .sort((a, b) => a[0].localeCompare(b[0]))
                      .slice(-14)
                      .map(([label, value]) => ({ label: label.slice(5), value }))}
                    color="bg-primary"
                    maxBars={14}
                  />
                </CardContent>
              </Card>
            )}
          </div>
        )}

        {/* ═══ ALERTS ═══ */}
        {tab === "alerts" && (
          <div className="space-y-3">
            {alerts.length === 0 ? (
              <Card className="border-border/30 bg-card/80 text-center py-12">
                <CardContent>
                  <Bell className="h-12 w-12 mx-auto text-muted-foreground/30 mb-3" />
                  <p className="text-muted-foreground">لا توجد تنبيهات 🎉</p>
                </CardContent>
              </Card>
            ) : alerts.map(alert => (
              <Card key={alert.id} className={`border-border/30 ${alert.resolved ? "bg-card/50 opacity-60" : "bg-card/80 border-yellow-600/20"}`}>
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className={`h-4 w-4 mt-0.5 shrink-0 ${alert.resolved ? "text-muted-foreground" : "text-yellow-400"}`} />
                    <div className="flex-1 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        {alertTypeLabel(alert.type)}
                        {alert.resolved && <Badge variant="secondary" className="text-xs">تم الحل</Badge>}
                        <span className="text-xs text-muted-foreground">{formatDate(alert.created_at)}</span>
                      </div>
                      <p className="text-sm">{alert.message}</p>
                      {alert.details && typeof alert.details === 'object' && (
                        <div className="mt-2 p-2 rounded bg-muted/20 text-xs font-mono space-y-0.5">
                          {Object.entries(alert.details).map(([k, v]) => (
                            <div key={k}><span className="text-muted-foreground">{k}:</span> <span dir="ltr">{String(v).slice(0, 200)}</span></div>
                          ))}
                        </div>
                      )}
                    </div>
                    {!alert.resolved && (
                      <Button variant="outline" size="sm" onClick={() => handleResolveAlert(alert.id)} className="shrink-0 gap-1">
                        <CheckCircle className="h-3 w-3" /> حل
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* ═══ CHATBOT ═══ */}
        {tab === "chatbot" && (
          <div className="space-y-6">
            {/* Sub-tabs */}
            <div className="flex gap-2 border-b border-border/30 pb-2">
              <Button
                variant={chatbotSubTab === 'analytics' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setChatbotSubTab('analytics')}
                className="gap-1"
              >
                <BarChart3 className="h-3.5 w-3.5" /> التحليلات
              </Button>
              <Button
                variant={chatbotSubTab === 'settings' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setChatbotSubTab('settings')}
                className="gap-1"
              >
                <Settings className="h-3.5 w-3.5" /> الإعدادات
              </Button>
            </div>
            {chatbotSubTab === 'analytics' && <ChatAnalytics />}
            {chatbotSubTab === 'settings' && <ChatbotSettings getToken={getToken} />}
          </div>
        )}

        {/* ═══ WEBHOOK LOGS ═══ */}
        {tab === "logs" && (
          <div className="space-y-3">
            <Card className="border-border/30 bg-card/80 overflow-hidden">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <FileText className="h-4 w-4 text-primary" /> سجل الويب هوك
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {webhookLogs.length === 0 ? (
                  <div className="text-center py-8">
                    <FileText className="h-12 w-12 mx-auto text-muted-foreground/30 mb-3" />
                    <p className="text-muted-foreground">لا توجد سجلات</p>
                  </div>
                ) : webhookLogs.map((log: any) => (
                  <div key={log.id} className="p-3 rounded-lg border border-border/20 bg-muted/10 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1">
                        <p className="text-sm font-medium">{getWebhookDescription(log)}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <Badge variant="outline" className="text-xs">{log.source || "سلة"}</Badge>
                          <span className="text-xs text-muted-foreground">{log.event_type || "-"}</span>
                          <span className="text-xs text-muted-foreground">{formatDate(log.created_at)}</span>
                        </div>
                      </div>
                    </div>
                    <Collapsible>
                      <CollapsibleTrigger className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors">
                        <ChevronDown className="h-3 w-3" /> عرض البيانات الخام
                      </CollapsibleTrigger>
                      <CollapsibleContent>
                        <pre className="mt-2 p-2 rounded bg-muted/20 text-xs font-mono overflow-x-auto max-h-40 text-muted-foreground" dir="ltr">
                          {JSON.stringify(log.payload, null, 2)}
                        </pre>
                      </CollapsibleContent>
                    </Collapsible>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        )}

        {/* ═══ SETTINGS ═══ */}
        {tab === "settings" && (
          <div className="space-y-6">
            <Card className="border-border/30 bg-card/80">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-primary" /> وسائل الدفع
                </CardTitle>
                <p className="text-xs text-muted-foreground">تحكم بوسائل الدفع المتاحة للعملاء في صفحة الشراء</p>
              </CardHeader>
              <CardContent className="space-y-3">
                {paymentMethodsSettings.map(pm => (
                  <div key={pm.id} className="flex items-center justify-between p-3 rounded-lg border border-border/20 bg-muted/10">
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-medium">{pm.label}</span>
                      <span className="text-[10px] font-mono text-muted-foreground">{pm.id}</span>
                    </div>
                    <Switch
                      checked={pm.is_enabled}
                      onCheckedChange={(checked) => handleTogglePaymentMethod(pm.id, checked)}
                      disabled={pmLoading === pm.id}
                    />
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* IPTV API Settings */}
            <Card className="border-border/30 bg-card/80">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Globe className="h-4 w-4 text-primary" /> إعدادات IPTV API
                </CardTitle>
                <p className="text-xs text-muted-foreground">تحكم بإعدادات الربط مع خادم IPTV (Neo4K Pro)</p>
              </CardHeader>
              <CardContent className="space-y-4">
                {iptvSettingsLoading ? (
                  <div className="flex justify-center py-6"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
                ) : (
                  <>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">رابط API</label>
                      <Input
                        value={iptvSettings.api_url}
                        onChange={e => setIptvSettings(prev => ({ ...prev, api_url: e.target.value }))}
                        dir="ltr"
                        placeholder="https://neo4kpro.me/api/api.php"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">معرّف الباقة (Pack ID)</label>
                      <Input
                        value={iptvSettings.pack_id}
                        onChange={e => setIptvSettings(prev => ({ ...prev, pack_id: e.target.value }))}
                        dir="ltr"
                        placeholder="42931"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">الهوست الافتراضي (Default Host)</label>
                      <Input
                        value={iptvSettings.default_host}
                        onChange={e => setIptvSettings(prev => ({ ...prev, default_host: e.target.value }))}
                        dir="ltr"
                        placeholder="http://neo4kpro.me"
                      />
                      <p className="text-[10px] text-muted-foreground">يُستخدم عند تعطيل الهوست الديناميكي</p>
                    </div>
                    <div className="flex items-center justify-between p-3 rounded-lg border border-border/20 bg-muted/10">
                      <div>
                        <span className="text-sm font-medium">الهوست الديناميكي</span>
                        <p className="text-[10px] text-muted-foreground mt-0.5">استخراج الهوست تلقائياً من رابط M3U المُرجع من API</p>
                      </div>
                      <Switch
                        checked={iptvSettings.use_dynamic_host}
                        onCheckedChange={(checked) => setIptvSettings(prev => ({ ...prev, use_dynamic_host: checked }))}
                      />
                    </div>
                    <Button onClick={handleSaveIptvSettings} disabled={iptvSaving} className="w-full gap-2">
                      {iptvSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Settings className="h-4 w-4" />}
                      حفظ إعدادات IPTV
                    </Button>
                  </>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* ═══ EDIT ORDER DIALOG ═══ */}
        <Dialog open={!!editingOrder} onOpenChange={(open) => !open && setEditingOrder(null)}>
          <DialogContent className="max-w-lg" dir="rtl">
            <DialogHeader>
              <DialogTitle>تعديل الطلب #{editingOrder?.salla_order_id}</DialogTitle>
            </DialogHeader>
            <div className="space-y-3 max-h-[60vh] overflow-y-auto">
              {[
                { key: 'salla_order_id', label: 'رقم الطلب' },
                { key: 'customer_name', label: 'اسم العميل' },
                { key: 'customer_phone', label: 'رقم الجوال' },
                { key: 'product_name', label: 'اسم المنتج' },
                { key: 'amount', label: 'المبلغ', type: 'number' },
                { key: 'error_message', label: 'رسالة الخطأ' },
              ].map(({ key, label, type }) => (
                <div key={key} className="space-y-1">
                  <label className="text-xs text-muted-foreground">{label}</label>
                  <Input
                    type={type || 'text'}
                    value={editOrderForm[key] ?? ''}
                    onChange={e => setEditOrderForm(prev => ({ ...prev, [key]: type === 'number' ? Number(e.target.value) : e.target.value }))}
                    dir={key.includes('phone') ? 'ltr' : 'auto'}
                  />
                </div>
              ))}
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">المدة</label>
                <Select value={String(editOrderForm.duration_months || 1)} onValueChange={val => setEditOrderForm(prev => ({ ...prev, duration_months: Number(val) }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">شهر واحد</SelectItem>
                    <SelectItem value="3">ثلاثة أشهر</SelectItem>
                    <SelectItem value="6">ستة أشهر</SelectItem>
                    <SelectItem value="12">سنة واحدة</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">الحالة</label>
                <Select value={editOrderForm.status || 'pending'} onValueChange={val => setEditOrderForm(prev => ({ ...prev, status: val }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {statusOptions.map(s => (
                      <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter className="gap-2">
              <Button variant="outline" onClick={() => setEditingOrder(null)}>إلغاء</Button>
              <Button onClick={handleSaveOrder} disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : 'حفظ التغييرات'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* ═══ EDIT CUSTOMER DIALOG ═══ */}
        <Dialog open={!!editingCustomer} onOpenChange={(open) => !open && setEditingCustomer(null)}>
          <DialogContent className="max-w-sm" dir="rtl">
            <DialogHeader>
              <DialogTitle>تعديل بيانات العميل</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">الاسم</label>
                <Input value={editCustomerForm.name} onChange={e => setEditCustomerForm(prev => ({ ...prev, name: e.target.value }))} />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">رقم الجوال</label>
                <Input value={editCustomerForm.phone} onChange={e => setEditCustomerForm(prev => ({ ...prev, phone: e.target.value }))} dir="ltr" />
              </div>
            </div>
            <DialogFooter className="gap-2">
              <Button variant="outline" onClick={() => setEditingCustomer(null)}>إلغاء</Button>
              <Button onClick={handleSaveCustomer} disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : 'حفظ التغييرات'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* ═══ CREATE ORDER DIALOG ═══ */}
        <Dialog open={showCreateOrder} onOpenChange={(open) => { setShowCreateOrder(open); if (!open) { setCustomerFound(null); } }}>
          <DialogContent className="max-w-lg" dir="rtl">
            <DialogHeader>
              <DialogTitle>إنشاء طلب جديد</DialogTitle>
            </DialogHeader>
            <div className="space-y-3 max-h-[60vh] overflow-y-auto">
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">رقم الطلب *</label>
                <Input
                  placeholder="MANUAL-001"
                  value={createOrderForm.salla_order_id ?? ''}
                  onChange={e => setCreateOrderForm(prev => ({ ...prev, salla_order_id: e.target.value }))}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">رقم الواتساب *</label>
                <CountryPhoneInput
                  phone={createOrderForm.customer_phone ?? ''}
                  onPhoneChange={val => handleOrderPhoneChange(val)}
                  countryCode={createOrderForm.country_code || '+966'}
                  onCountryCodeChange={val => setCreateOrderForm(prev => ({ ...prev, country_code: val }))}
                  placeholder="رقم الواتس"
                >
                  {customerSearchLoading && <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1"><Loader2 className="h-3 w-3 animate-spin" /> جاري البحث...</p>}
                  {customerFound === true && <p className="text-xs text-emerald-500 flex items-center gap-1 mt-1"><CheckCircle className="h-3 w-3" /> تم العثور على العميل وربطه تلقائياً</p>}
                  {customerFound === false && <p className="text-xs text-yellow-500 mt-1">عميل جديد — أدخل الاسم أدناه</p>}
                </CountryPhoneInput>
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">اسم العميل {customerFound === false ? '*' : ''}</label>
                <Input
                  placeholder="اسم العميل"
                  value={createOrderForm.customer_name ?? ''}
                  onChange={e => setCreateOrderForm(prev => ({ ...prev, customer_name: e.target.value }))}
                  disabled={customerFound === true}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">اليوزر (Username) *</label>
                <Input
                  placeholder="اسم المستخدم"
                  value={createOrderForm.username ?? ''}
                  onChange={e => setCreateOrderForm(prev => ({ ...prev, username: e.target.value }))}
                  dir="ltr"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">الباسوورد (Password) *</label>
                <Input
                  placeholder="كلمة المرور"
                  value={createOrderForm.password ?? ''}
                  onChange={e => setCreateOrderForm(prev => ({ ...prev, password: e.target.value }))}
                  dir="ltr"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">اسم المنتج (اختياري)</label>
                <Input
                  placeholder="الباقة الشاملة"
                  value={createOrderForm.product_name ?? ''}
                  onChange={e => setCreateOrderForm(prev => ({ ...prev, product_name: e.target.value }))}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">المبلغ (اختياري)</label>
                <Input
                  type="number"
                  placeholder="0"
                  value={createOrderForm.amount ?? ''}
                  onChange={e => setCreateOrderForm(prev => ({ ...prev, amount: e.target.value === '' ? '' : Number(e.target.value) }))}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">المدة</label>
                <Select value={String(createOrderForm.duration_months)} onValueChange={val => setCreateOrderForm(prev => ({ ...prev, duration_months: Number(val) }))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">شهر واحد</SelectItem>
                    <SelectItem value="3">ثلاثة أشهر</SelectItem>
                    <SelectItem value="6">ستة أشهر</SelectItem>
                    <SelectItem value="12">سنة واحدة</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">الحالة</label>
                <Select value={createOrderForm.status || 'pending'} onValueChange={val => setCreateOrderForm(prev => ({ ...prev, status: val }))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {statusOptions.map(s => (
                      <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter className="gap-2">
              <Button variant="outline" onClick={() => setShowCreateOrder(false)}>إلغاء</Button>
              <Button onClick={handleCreateOrder} disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : 'إنشاء الطلب'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* ═══ CREATE CUSTOMER DIALOG ═══ */}
        <Dialog open={showCreateCustomer} onOpenChange={setShowCreateCustomer}>
          <DialogContent className="max-w-sm" dir="rtl">
            <DialogHeader>
              <DialogTitle>إضافة عميل جديد</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">الاسم *</label>
                <Input placeholder="اسم العميل" value={createCustomerForm.name} onChange={e => setCreateCustomerForm(prev => ({ ...prev, name: e.target.value }))} />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">رقم الواتساب *</label>
                <CountryPhoneInput
                  phone={createCustomerForm.phone}
                  onPhoneChange={val => setCreateCustomerForm(prev => ({ ...prev, phone: val }))}
                  countryCode={createCustomerForm.country_code || '+966'}
                  onCountryCodeChange={val => setCreateCustomerForm(prev => ({ ...prev, country_code: val }))}
                  placeholder="رقم الواتس"
                />
              </div>
            </div>
            <DialogFooter className="gap-2">
              <Button variant="outline" onClick={() => setShowCreateCustomer(false)}>إلغاء</Button>
              <Button onClick={handleCreateCustomer} disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : 'إضافة العميل'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* ═══ DELETE CONFIRMATION ═══ */}
        <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
          <AlertDialogContent dir="rtl">
            <AlertDialogHeader>
              <AlertDialogTitle>تأكيد الحذف</AlertDialogTitle>
              <AlertDialogDescription>
                هل أنت متأكد من حذف {deleteTarget?.type === 'order' ? `الطلب #${deleteTarget?.label}` : `العميل "${deleteTarget?.label}"`}؟ لا يمكن التراجع عن هذا الإجراء.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="gap-2">
              <AlertDialogCancel>إلغاء</AlertDialogCancel>
              <AlertDialogAction onClick={handleDelete} disabled={deleting} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'حذف'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* ═══ RECEIPT VIEWER ═══ */}
        <Dialog open={!!receiptViewUrl} onOpenChange={(open) => !open && setReceiptViewUrl(null)}>
          <DialogContent className="max-w-lg" dir="rtl">
            <DialogHeader>
              <DialogTitle>إيصال التحويل</DialogTitle>
            </DialogHeader>
            {receiptViewUrl && (
              <img src={receiptViewUrl} alt="إيصال" className="w-full max-h-[70vh] object-contain rounded-lg border border-border" />
            )}
          </DialogContent>
        </Dialog>

        {/* ═══ REJECT ORDER DIALOG ═══ */}
        <Dialog open={!!rejectDialogOrder} onOpenChange={(open) => !open && setRejectDialogOrder(null)}>
          <DialogContent className="max-w-sm" dir="rtl">
            <DialogHeader>
              <DialogTitle>رفض الطلب</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                رفض الطلب <span className="font-mono text-primary">{rejectDialogOrder?.order_number}</span> للعميل {rejectDialogOrder?.customer_name}
              </p>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">سبب الرفض (اختياري)</label>
                <Input
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="مثال: الإيصال غير واضح"
                />
              </div>
            </div>
            <DialogFooter className="gap-2">
              <Button variant="outline" onClick={() => setRejectDialogOrder(null)}>إلغاء</Button>
              <Button variant="destructive" onClick={handleRejectOrder} disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : 'رفض الطلب'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* ═══ ORDER DETAIL MODAL ═══ */}
        <Dialog open={!!selectedOrderDetail} onOpenChange={(open) => !open && setSelectedOrderDetail(null)}>
          <DialogContent className="max-w-lg" dir="rtl">
            <DialogHeader>
              <div className="flex items-center justify-between">
                <DialogTitle className="flex items-center gap-2">
                  طلب #{selectedOrderDetail?.order_number}
                  {selectedOrderDetail?.subscription_id && (
                    <Badge variant="secondary" className="text-[10px]">تجديد</Badge>
                  )}
                </DialogTitle>
              </div>
            </DialogHeader>
            {selectedOrderDetail && (
              <div className="space-y-4 max-h-[65vh] overflow-y-auto">
                {/* Basic details */}
                <div className="space-y-2">
                  {[
                    { l: "العميل", v: selectedOrderDetail.customer_name },
                    { l: "الجوال", v: selectedOrderDetail.customer_phone },
                    { l: "الباقة", v: selectedOrderDetail.product_name },
                    { l: "المبلغ", v: selectedOrderDetail.amount != null ? `${selectedOrderDetail.amount} ﷼` : "—" },
                    { l: "وسيلة الدفع", v: (() => {
                      const m: Record<string, string> = { bank_transfer: "تحويل بنكي", tamara: "تمارا", tabby: "تابي", apple_pay: "Apple Pay", mada: "مدى", visa: "فيزا" };
                      return m[selectedOrderDetail.payment_method || ''] || selectedOrderDetail.payment_method || "—";
                    })() },
                  ].map(({ l, v }) => (
                    <div key={l} className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground text-xs">{l}</span>
                      <span className="font-medium text-xs">{v || "—"}</span>
                    </div>
                  ))}
                </div>

                {/* IPTV Credentials */}
                {selectedOrderDetail.status === "completed" && selectedOrderDetail.iptv_username && (
                  <div className="rounded-lg bg-emerald-500/5 border border-emerald-500/20 p-4 space-y-3">
                    <p className="text-xs font-semibold text-emerald-500 mb-2">بيانات الاشتراك</p>
                    {[
                      { label: "Username", value: selectedOrderDetail.iptv_username },
                      { label: "Password", value: selectedOrderDetail.iptv_password || "" },
                      { label: "M3U URL", value: selectedOrderDetail.m3u_url || "" },
                    ].filter(i => i.value).map(({ label, value }) => (
                      <div key={label} className="space-y-1">
                        <div className="text-[10px] text-muted-foreground">{label}</div>
                        <div className="flex items-center gap-2">
                          <code className="flex-1 text-xs font-mono bg-muted/30 rounded px-2 py-1 break-all" dir="ltr">{value}</code>
                          <CopyButton text={value} label={label} />
                        </div>
                      </div>
                    ))}
                    {selectedOrderDetail.subscription_start && (
                      <div className="grid grid-cols-2 gap-2 pt-2">
                        <div>
                          <div className="text-[10px] text-muted-foreground">تاريخ البدء</div>
                          <div className="text-xs font-medium">{new Date(selectedOrderDetail.subscription_start).toLocaleDateString("en-GB")}</div>
                        </div>
                        <div>
                          <div className="text-[10px] text-muted-foreground">تاريخ الانتهاء</div>
                          <div className="text-xs font-medium">{selectedOrderDetail.subscription_end ? new Date(selectedOrderDetail.subscription_end).toLocaleDateString("en-GB") : "—"}</div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Receipt */}
                {selectedOrderDetail.receipt_url && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-muted-foreground">إيصال التحويل</p>
                    {selectedOrderDetail.receipt_url.endsWith('.pdf') ? (
                      <a href={selectedOrderDetail.receipt_url} target="_blank" rel="noopener noreferrer" className="text-primary text-xs hover:underline">📄 Download PDF</a>
                    ) : (
                      <img src={selectedOrderDetail.receipt_url} alt="إيصال" className="w-full max-h-[200px] object-contain rounded-lg border border-border" />
                    )}
                  </div>
                )}

                {/* Actions for pending orders */}
                {selectedOrderDetail.status === "pending" && (
                  <div className="space-y-3 pt-2">
                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        onClick={() => { handleApproveOrder(selectedOrderDetail.id); setSelectedOrderDetail(null); }}
                        disabled={approving === selectedOrderDetail.id}
                        className="bg-emerald-600 hover:bg-emerald-700"
                      >
                        {approving === selectedOrderDetail.id ? <Loader2 className="h-4 w-4 animate-spin" /> : "✅ تفعيل"}
                      </Button>
                      <Button
                        variant="destructive"
                        onClick={() => { setRejectDialogOrder(selectedOrderDetail); setSelectedOrderDetail(null); }}
                      >
                        إلغاء
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}

