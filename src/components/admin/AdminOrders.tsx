import { useState, useEffect, useCallback, useMemo } from 'react';
import * as XLSX from 'xlsx';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { toast } from 'sonner';
import {
  Loader2, Search, Download, Plus, Pencil, Trash2, Activity,
  CheckCircle, ChevronLeft, ChevronRight, ChevronsUpDown, Check,
  ArrowRight, User, Package, CreditCard, FileText, Globe, Calendar,
  Phone, Hash, Clock, ExternalLink, Image, RefreshCw, PanelRightOpen, PanelRightClose
} from 'lucide-react';
import { apiFetch, formatDate, paymentMethodLabel, statusBadge, statusOptions, CopyButton, type Order } from './shared';

const PAGE_SIZE = 20;

interface SimpleCustomer {
  name: string;
  phone: string;
}

interface OrderDetail {
  order: Order;
  subscription: any;
  customer: any;
  plan: any;
  webhook_logs: any[];
}

const STATUS_FILTERS = [
  { id: 'all', label: 'الكل', icon: '📋' },
  { id: 'completed', label: 'مكتمل', icon: '✅' },
  { id: 'completed_manual', label: 'مكتمل يدوياً', icon: '🔧' },
  { id: 'renewal_completed', label: 'تمديد مكتمل', icon: '🔄' },
  { id: 'pending', label: 'بإنتظار المراجعة', icon: '⏳' },
  { id: 'renewal_failed', label: 'فشل التمديد', icon: '❌' },
  { id: 'cancelled', label: 'ملغي', icon: '🚫' },
  { id: 'failed', label: 'فشل', icon: '💥' },
];

export default function AdminOrders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [orderFilter, setOrderFilter] = useState('all');
  const [autoApprove, setAutoApprove] = useState(false);
  const [autoApproveLoading, setAutoApproveLoading] = useState(false);
  const [autoApproveMethods, setAutoApproveMethods] = useState<Record<string, boolean>>({
    tamara: true, paypal: true, bank_transfer: false,
  });
  const [approving, setApproving] = useState<string | null>(null);
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [editOrderForm, setEditOrderForm] = useState<Record<string, any>>({});
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; label: string } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [rejectDialogOrder, setRejectDialogOrder] = useState<Order | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // Selected order detail
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [orderDetail, setOrderDetail] = useState<OrderDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Mobile view state
  const [mobileView, setMobileView] = useState<'filters' | 'list' | 'detail'>('list');
  // Sidebar collapse state
  const [sidebarOpen, setSidebarOpen] = useState(true);

  // Customer list for dropdown
  const [customersList, setCustomersList] = useState<SimpleCustomer[]>([]);
  const [customersLoaded, setCustomersLoaded] = useState(false);

  // Create order
  const [showCreateOrder, setShowCreateOrder] = useState(false);
  const [createOrderForm, setCreateOrderForm] = useState<Record<string, any>>({
    customer_name: '', customer_phone: '', product_name: '', amount: '',
    status: 'completed_manual', username: '', password: '',
  });
  const [fetchingIptv, setFetchingIptv] = useState(false);
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerPopoverOpen, setCustomerPopoverOpen] = useState(false);

  // Status counts
  const [statusCounts, setStatusCounts] = useState<Record<string, number>>({});

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const params = `orders&limit=${PAGE_SIZE}&offset=${page * PAGE_SIZE}${orderFilter !== 'all' ? `&status=${orderFilter}` : ''}${searchQuery ? `&search=${encodeURIComponent(searchQuery)}` : ''}`;
      const data = await apiFetch(params);
      setOrders(data.orders || []);
      setTotalCount(data.total || data.orders?.length || 0);
    } catch (e: any) {
      toast.error('فشل تحميل الطلبات');
    }
    setLoading(false);
  }, [page, orderFilter, searchQuery]);

  useEffect(() => { loadOrders(); }, [loadOrders]);

  // Load stats for status counts
  useEffect(() => {
    apiFetch('stats').then(d => {
      if (d?.orders) {
        setStatusCounts({
          all: d.orders.total || 0,
          completed: d.orders.completed || 0,
          pending: d.orders.pending || 0,
          failed: d.orders.failed || 0,
        });
      }
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (customersLoaded) return;
    apiFetch('customers').then(data => {
      const custs: SimpleCustomer[] = (data.customers || [])
        .filter((c: any) => c.name && c.phone)
        .map((c: any) => ({ name: c.name, phone: c.phone }));
      setCustomersList(custs);
      setCustomersLoaded(true);
    }).catch(() => {});
  }, [customersLoaded]);

  useEffect(() => {
    apiFetch('get_admin_settings').then(d => {
      setAutoApprove(!!d?.auto_approve);
      if (d?.auto_approve_methods) setAutoApproveMethods(d.auto_approve_methods);
    }).catch(() => {});
  }, []);

  // Load order detail when selected
  useEffect(() => {
    if (!selectedOrderId) { setOrderDetail(null); return; }
    setDetailLoading(true);
    apiFetch(`order_detail&order_id=${selectedOrderId}`)
      .then(data => setOrderDetail(data))
      .catch(() => toast.error('فشل تحميل تفاصيل الطلب'))
      .finally(() => setDetailLoading(false));
  }, [selectedOrderId]);

  const handleToggleAutoApprove = async (checked: boolean) => {
    setAutoApproveLoading(true);
    try {
      await apiFetch('update_admin_settings', 'POST', { auto_approve: checked });
      setAutoApprove(checked);
      toast.success(checked ? 'تم تفعيل التفعيل التلقائي ⚡' : 'تم إيقاف التفعيل التلقائي');
    } catch (e: any) { toast.error('فشل: ' + e.message); }
    setAutoApproveLoading(false);
  };

  const handleToggleMethodAutoApprove = async (method: string, enabled: boolean) => {
    const updated = { ...autoApproveMethods, [method]: enabled };
    setAutoApproveMethods(updated);
    try {
      await apiFetch('update_admin_settings', 'POST', { auto_approve_methods: updated });
      toast.success(enabled ? `تم تفعيل التفعيل التلقائي لـ ${paymentMethodLabel(method)} ✅` : `تم إيقاف التفعيل التلقائي لـ ${paymentMethodLabel(method)}`);
    } catch (e: any) {
      toast.error('فشل: ' + e.message);
      setAutoApproveMethods(prev => ({ ...prev, [method]: !enabled }));
    }
  };

  const handleApproveOrder = async (orderId: string) => {
    setApproving(orderId);
    try {
      const result = await apiFetch('approve_order', 'POST', { order_id: orderId });
      toast.success(`تم تفعيل الاشتراك ✅ ${result.isRenewal ? '(تجديد)' : '(جديد)'}`);
      loadOrders();
      if (selectedOrderId === orderId) setSelectedOrderId(orderId); // refresh detail
    } catch (e: any) { toast.error('فشل التفعيل: ' + e.message); }
    setApproving(null);
  };

  const handleQuickStatusChange = async (orderId: string, newStatus: string) => {
    try {
      await apiFetch('update_order', 'POST', { order_id: orderId, status: newStatus });
      toast.success('تم تحديث الحالة ✅');
      loadOrders();
    } catch (e: any) { toast.error('فشل: ' + e.message); }
  };

  const handleRejectOrder = async () => {
    if (!rejectDialogOrder) return;
    setSaving(true);
    try {
      await apiFetch('reject_order', 'POST', { order_id: rejectDialogOrder.id, reason: rejectReason || 'لم يتم التحقق من الدفع' });
      toast.success('تم رفض الطلب ✅');
      setRejectDialogOrder(null);
      setRejectReason('');
      loadOrders();
    } catch (e: any) { toast.error('فشل: ' + e.message); }
    setSaving(false);
  };

  const openEditOrder = (order: Order) => {
    setEditOrderForm({
      salla_order_id: order.salla_order_id, customer_name: order.customer_name || '',
      customer_phone: order.customer_phone, product_name: order.product_name || '',
      amount: order.amount, duration_months: order.duration_months, status: order.status,
      error_message: order.error_message || '',
    });
    setEditingOrder(order);
  };

  const handleSaveOrder = async () => {
    if (!editingOrder) return;
    setSaving(true);
    try {
      await apiFetch('update_order', 'POST', { order_id: editingOrder.id, ...editOrderForm });
      toast.success('تم تحديث الطلب ✅');
      setEditingOrder(null);
      loadOrders();
    } catch (e: any) { toast.error('فشل: ' + e.message); }
    setSaving(false);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiFetch('delete_order', 'POST', { order_id: deleteTarget.id });
      toast.success('تم الحذف ✅');
      setDeleteTarget(null);
      if (selectedOrderId === deleteTarget.id) setSelectedOrderId(null);
      loadOrders();
    } catch (e: any) { toast.error('فشل: ' + e.message); }
    setDeleting(false);
  };

  const filteredCustomers = useMemo(() => {
    if (!customerSearch.trim()) return customersList;
    const q = customerSearch.toLowerCase();
    return customersList.filter(c => c.name.toLowerCase().includes(q) || c.phone.includes(q));
  }, [customersList, customerSearch]);

  const handleFetchIptvInfo = async () => {
    const { username, password } = createOrderForm;
    if (!username || !password) { toast.error('أدخل اليوزر والباسوورد أولاً'); return; }
    setFetchingIptv(true);
    try {
      const data = await apiFetch('lookup_iptv_user', 'POST', { username, password });
      if (data.expires_at) {
        setCreateOrderForm(p => ({ ...p, iptv_host: data.host || 'http://supr4k.org', iptv_expires_at: data.expires_at, iptv_status: data.status || '' }));
        toast.success('تم جلب البيانات ✅');
      } else { toast.error('لم يتم العثور على بيانات'); }
    } catch (e: any) { toast.error('فشل: ' + e.message); }
    setFetchingIptv(false);
  };

  const handleCreateOrder = async () => {
    if (!createOrderForm.customer_phone) { toast.error('يرجى اختيار عميل'); return; }
    if (createOrderForm.status === 'completed_manual' && (!createOrderForm.username || !createOrderForm.password)) {
      toast.error('اليوزر والباسوورد مطلوبان للحالة "مكتمل يدوياً"'); return;
    }
    setSaving(true);
    try {
      await apiFetch('create_order', 'POST', { ...createOrderForm, amount: createOrderForm.amount === '' ? null : createOrderForm.amount });
      toast.success('تم إنشاء الطلب ✅');
      setShowCreateOrder(false);
      setCreateOrderForm({ customer_name: '', customer_phone: '', product_name: '', amount: '', status: 'completed_manual', username: '', password: '' });
      setCustomerSearch('');
      loadOrders();
    } catch (e: any) { toast.error('فشل: ' + e.message); }
    setSaving(false);
  };

  const exportOrdersToExcel = () => {
    if (orders.length === 0) { toast.error('لا توجد طلبات للتصدير'); return; }
    const rows = orders.map(o => ({
      'رقم الطلب': o.order_number || o.salla_order_id, 'العميل': o.customer_name || '-',
      'الجوال': o.customer_phone, 'الباقة': o.product_name || '-', 'المبلغ': o.amount,
      'المدة': o.duration_months, 'الحالة': o.status, 'التاريخ': o.created_at,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Orders');
    XLSX.writeFile(wb, `orders-${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const totalPages = Math.ceil(totalCount / PAGE_SIZE);

  const orderTypeLabel = (type?: string) => {
    if (type === 'renewal') return 'تمديد';
    return 'جديد';
  };

  const formatFullDate = (d: string) =>
    new Date(d).toLocaleDateString('ar-SA', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });

  // ─── RENDER ───

  return (
    <div className="h-[calc(100vh-140px)] flex flex-col gap-2" dir="rtl">
      {/* Top toolbar */}
      <div className="flex items-center justify-between gap-2 flex-wrap shrink-0">
        <div className="flex items-center gap-2">
          {/* Sidebar toggle */}
          <Button variant="outline" size="sm" className="hidden md:flex h-8 w-8 p-0" onClick={() => setSidebarOpen(p => !p)} title={sidebarOpen ? 'إخفاء القائمة' : 'إظهار القائمة'}>
            {sidebarOpen ? <PanelRightClose className="h-4 w-4" /> : <PanelRightOpen className="h-4 w-4" />}
          </Button>
          <Button variant="outline" size="sm" className="gap-2 h-8" onClick={() => setShowCreateOrder(true)}><Plus className="h-3.5 w-3.5" /> إضافة</Button>
          <Button variant="outline" size="sm" className="gap-2 h-8" onClick={exportOrdersToExcel}><Download className="h-3.5 w-3.5" /> تصدير</Button>
        </div>
        {/* Mobile toggle */}
        <div className="flex gap-1 md:hidden">
          <Button variant={mobileView === 'filters' ? 'default' : 'outline'} size="sm" onClick={() => setMobileView('filters')}>الفلاتر</Button>
          <Button variant={mobileView === 'list' ? 'default' : 'outline'} size="sm" onClick={() => setMobileView('list')}>القائمة</Button>
          {selectedOrderId && <Button variant={mobileView === 'detail' ? 'default' : 'outline'} size="sm" onClick={() => setMobileView('detail')}>التفاصيل</Button>}
        </div>
      </div>

      {/* 3-Column Layout */}
      <div className="flex-1 flex gap-2 min-h-0 overflow-hidden">

        {/* ─── Column 1: Filters (collapsible) ─── */}
        <div className={`shrink-0 flex-col gap-2 transition-all duration-300 ease-in-out ${sidebarOpen ? 'w-[200px] opacity-100' : 'w-0 opacity-0 overflow-hidden'} ${mobileView === 'filters' ? 'flex' : 'hidden'} md:flex`}>
          <Card className="border-border/30 bg-card/80 flex-1 overflow-hidden">
            <CardContent className="p-3 space-y-1">
              <p className="text-xs font-bold text-muted-foreground mb-2">حالة الطلب</p>
              {STATUS_FILTERS.map(f => (
                <button
                  key={f.id}
                  onClick={() => { setOrderFilter(f.id); setPage(0); setMobileView('list'); }}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-sm transition-colors ${
                    orderFilter === f.id ? 'bg-primary text-primary-foreground' : 'hover:bg-muted/50'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <span className="text-xs">{f.icon}</span>
                    <span className="font-medium">{f.label}</span>
                  </span>
                  {statusCounts[f.id] !== undefined && (
                    <span className={`text-[11px] font-bold ${orderFilter === f.id ? 'text-primary-foreground/80' : 'text-muted-foreground'}`}>
                      {statusCounts[f.id]}
                    </span>
                  )}
                </button>
              ))}
            </CardContent>
          </Card>

          {/* Auto-approve settings */}
          <Card className="border-border/30 bg-card/80 shrink-0">
            <CardContent className="p-3 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Activity className={`h-3.5 w-3.5 ${autoApprove ? 'text-emerald-500' : 'text-muted-foreground'}`} />
                  <span className="text-xs font-semibold">التفعيل التلقائي</span>
                </div>
                <Switch checked={autoApprove} onCheckedChange={handleToggleAutoApprove} disabled={autoApproveLoading} />
              </div>
              {autoApprove && (
                <div className="space-y-1.5 pt-1">
                  {[
                    { id: 'tamara', label: 'تمارا' },
                    { id: 'paypal', label: 'PayPal' },
                    { id: 'bank_transfer', label: 'تحويل بنكي' },
                  ].map(pm => (
                    <div key={pm.id} className="flex items-center justify-between">
                      <span className="text-[11px]">{pm.label}</span>
                      <Switch checked={autoApproveMethods[pm.id] ?? false} onCheckedChange={(v) => handleToggleMethodAutoApprove(pm.id, v)} />
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* ─── Column 2: Order List ─── */}
        <div className={`w-[300px] shrink-0 flex flex-col gap-2 min-h-0 ${mobileView === 'list' ? 'flex' : 'hidden'} md:flex border-l border-border/30`}>
          {/* Search */}
          <div className="relative shrink-0">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="ابحث بالاسم أو الرقم..."
              value={searchQuery}
              onChange={e => { setSearchQuery(e.target.value); setPage(0); }}
              className="pr-10 h-9 text-sm"
              dir="auto"
            />
          </div>

          {/* Order cards */}
          <ScrollArea className="flex-1">
            {loading ? (
              <div className="flex justify-center py-12"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>
            ) : orders.length === 0 ? (
              <p className="text-center text-sm text-muted-foreground py-8">لا توجد طلبات</p>
            ) : (
              <div className="space-y-1.5 pl-2">
                {orders.map(order => (
                  <button
                    key={order.id}
                    onClick={() => { setSelectedOrderId(order.id); setMobileView('detail'); }}
                    className={`w-full text-right rounded-lg border p-3 transition-all ${
                      selectedOrderId === order.id
                        ? 'border-primary bg-primary/5 shadow-sm'
                        : 'border-border/30 bg-card/80 hover:border-border/60 hover:bg-muted/30'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-mono text-xs font-bold text-primary">{order.order_number || '—'}</span>
                          {statusBadge(order.status)}
                        </div>
                        <p className="text-sm font-medium truncate">{order.customer_name || 'بدون اسم'}</p>
                        <div className="flex items-center gap-3 mt-1">
                          <span className="text-[11px] text-muted-foreground" dir="ltr">{order.customer_phone}</span>
                          <span className="text-[11px] text-muted-foreground">{formatDate(order.created_at)}</span>
                        </div>
                      </div>
                      {order.amount != null && (
                        <span className="text-xs font-bold text-foreground whitespace-nowrap">{order.amount} ﷼</span>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </ScrollArea>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-1 shrink-0 py-1">
              <Button variant="outline" size="sm" className="h-7 w-7 p-0" disabled={page === 0} onClick={() => setPage(p => p - 1)}>
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
              <span className="text-xs text-muted-foreground px-2">{page + 1} / {totalPages}</span>
              <Button variant="outline" size="sm" className="h-7 w-7 p-0" disabled={page >= totalPages - 1} onClick={() => setPage(p => p + 1)}>
                <ChevronLeft className="h-3.5 w-3.5" />
              </Button>
            </div>
          )}
        </div>

        {/* ─── Column 3: Order Detail ─── */}
        <div className={`flex-1 min-w-0 min-h-0 ${mobileView === 'detail' || (!selectedOrderId && mobileView !== 'filters') ? 'flex' : 'hidden'} md:flex flex-col border-l border-border/30 pl-2`}>
          {!selectedOrderId ? (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center text-muted-foreground">
                <FileText className="h-10 w-10 mx-auto mb-3 opacity-30" />
                <p className="text-sm">اختر طلباً لعرض تفاصيله</p>
              </div>
            </div>
          ) : detailLoading ? (
            <div className="flex-1 flex items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : orderDetail ? (
             <ScrollArea className="flex-1">
              <div className="space-y-4 p-2">
                {/* Mobile back button */}
                <Button variant="ghost" size="sm" className="md:hidden gap-2 mb-2" onClick={() => setMobileView('list')}>
                  <ArrowRight className="h-4 w-4" /> العودة للقائمة
                </Button>

                {/* Header row with status + actions */}
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-lg font-bold">طلب #{orderDetail.order.order_number || '—'}</h3>
                      {statusBadge(orderDetail.order.status)}
                      <Badge variant="outline" className="text-[11px]">{orderTypeLabel(orderDetail.order.order_type)}</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">{formatFullDate(orderDetail.order.created_at)}</p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {orderDetail.order.status === 'pending' && (
                      <>
                        <Button size="sm" onClick={() => handleApproveOrder(orderDetail.order.id)} className="bg-emerald-600 hover:bg-emerald-700 h-7 text-[11px] gap-1 px-2.5">
                          {approving === orderDetail.order.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <><CheckCircle className="h-3 w-3" /> تفعيل</>}
                        </Button>
                        <Button size="sm" variant="destructive" className="h-7 text-[11px] px-2.5" onClick={() => setRejectDialogOrder(orderDetail.order as any)}>رفض</Button>
                      </>
                    )}
                    <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => openEditOrder(orderDetail.order as any)}><Pencil className="h-3.5 w-3.5" /></Button>
                    <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-destructive" onClick={() => setDeleteTarget({ id: orderDetail.order.id, label: orderDetail.order.order_number || '' })}><Trash2 className="h-3.5 w-3.5" /></Button>
                  </div>
                </div>

                <Separator />

                {/* Horizontal quick-info bar like Salla */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-center">
                  <div className="rounded-lg border border-border/30 bg-card/80 p-2.5">
                    <p className="text-[10px] text-muted-foreground mb-0.5">رقم الطلب</p>
                    <p className="text-xs font-bold font-mono text-primary">{orderDetail.order.order_number || '—'}</p>
                  </div>
                  <div className="rounded-lg border border-border/30 bg-card/80 p-2.5">
                    <p className="text-[10px] text-muted-foreground mb-0.5">تاريخ الطلب</p>
                    <p className="text-[11px] font-medium">{new Date(orderDetail.order.created_at).toLocaleDateString('ar-SA', { year: 'numeric', month: 'short', day: 'numeric' })}</p>
                  </div>
                  <div className="rounded-lg border border-border/30 bg-card/80 p-2.5">
                    <p className="text-[10px] text-muted-foreground mb-0.5">قناة الطلب</p>
                    <p className="text-[11px] font-medium">{orderDetail.order.platform_name || 'الموقع'}</p>
                  </div>
                  <div className="rounded-lg border border-border/30 bg-card/80 p-2.5">
                    <p className="text-[10px] text-muted-foreground mb-0.5">مصدر الدفع</p>
                    <p className="text-[11px] font-medium">{paymentMethodLabel(orderDetail.order.payment_method)}</p>
                  </div>
                </div>

                {/* Main content: 2-column grid on larger screens */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">

                  {/* (أ) Customer Info */}
                  <DetailSection title="معلومات العميل" icon={<User className="h-3.5 w-3.5" />}>
                    <DetailRow label="الاسم" value={orderDetail.order.customer_name || orderDetail.customer?.name || '—'} />
                    <DetailRow label="رقم الجوال" value={orderDetail.order.customer_phone} dir="ltr" copyable />
                    {orderDetail.customer?.city && <DetailRow label="المدينة" value={orderDetail.customer.city} />}
                    {orderDetail.customer?.country && <DetailRow label="الدولة" value={orderDetail.customer.country} />}
                    {orderDetail.customer?.device_type && <DetailRow label="الجهاز" value={`${orderDetail.customer.device_type} ${orderDetail.customer.device_os || ''}`} />}
                    {orderDetail.customer?.customer_id && <DetailRow label="رقم العميل" value={orderDetail.customer.customer_id} />}
                  </DetailSection>

                  {/* (ب) Order Info */}
                  <DetailSection title="معلومات الطلب" icon={<Hash className="h-3.5 w-3.5" />}>
                    <DetailRow label="رقم الطلب" value={orderDetail.order.order_number || '—'} />
                    {orderDetail.order.salla_order_id && <DetailRow label="رقم الطلب الخارجي" value={orderDetail.order.salla_order_id} />}
                    <DetailRow label="نوع الطلب" value={orderTypeLabel(orderDetail.order.order_type)} />
                    {orderDetail.order.parent_order_id && <DetailRow label="مرتبط بطلب" value={orderDetail.order.parent_order_id.slice(0, 8) + '...'} />}
                    {orderDetail.order.admin_note && <DetailRow label="ملاحظة الأدمن" value={orderDetail.order.admin_note} />}
                    {orderDetail.order.error_message && (
                      <div className="rounded-md bg-destructive/10 p-2 mt-1">
                        <p className="text-[11px] text-destructive font-medium">{orderDetail.order.error_message}</p>
                      </div>
                    )}
                  </DetailSection>
                </div>

                {/* (ت) Payment Source — full width */}
                <DetailSection title="مصدر الدفع" icon={<CreditCard className="h-3.5 w-3.5" />}>
                  <DetailRow label="وسيلة الدفع" value={paymentMethodLabel(orderDetail.order.payment_method)} />
                  {orderDetail.order.platform_name && <DetailRow label="المنصة" value={orderDetail.order.platform_name} />}

                  {/* Tamara details */}
                  {orderDetail.order.payment_method === 'tamara' && (
                    <div className="mt-2 rounded-lg bg-muted/30 border border-border/20 p-2.5 space-y-1.5">
                      <p className="text-[11px] font-bold text-muted-foreground flex items-center gap-1">
                        <Globe className="h-3 w-3" /> بيانات تمارا
                      </p>
                      {orderDetail.order.tamara_order_id && <DetailRow label="رقم طلب تمارا" value={orderDetail.order.tamara_order_id} copyable small />}
                      {orderDetail.order.tamara_status && <DetailRow label="حالة تمارا" value={orderDetail.order.tamara_status} small />}
                    </div>
                  )}

                  {/* PayPal details */}
                  {orderDetail.order.payment_method === 'paypal' && orderDetail.order.paypal_status && (
                    <div className="mt-2 rounded-lg bg-muted/30 border border-border/20 p-2.5 space-y-1.5">
                      <p className="text-[11px] font-bold text-muted-foreground">بيانات PayPal</p>
                      <DetailRow label="حالة PayPal" value={orderDetail.order.paypal_status} small />
                    </div>
                  )}

                  {/* Bank transfer receipt */}
                  {orderDetail.order.payment_method === 'bank_transfer' && orderDetail.order.receipt_url && (
                    <div className="mt-2 space-y-1.5">
                      <p className="text-[11px] font-bold text-muted-foreground flex items-center gap-1">
                        <Image className="h-3 w-3" /> إيصال التحويل
                      </p>
                      <img src={orderDetail.order.receipt_url} alt="إيصال" className="w-full max-h-[200px] object-contain rounded-lg border border-border" />
                    </div>
                  )}
                </DetailSection>

                {/* Webhook logs */}
                {orderDetail.webhook_logs && orderDetail.webhook_logs.length > 0 && (
                  <DetailSection title="سجل الإشعارات (Webhook)" icon={<RefreshCw className="h-3.5 w-3.5" />}>
                    <div className="space-y-2">
                      {orderDetail.webhook_logs.map((log: any, i: number) => (
                        <div key={log.id || i} className="rounded-lg bg-muted/20 border border-border/20 p-2.5">
                          <div className="flex items-center justify-between mb-1">
                            <Badge variant="outline" className="text-[10px]">{log.event_type || log.source || '—'}</Badge>
                            <span className="text-[10px] text-muted-foreground">{formatDate(log.created_at)}</span>
                          </div>
                          {log.payload && (
                            <pre className="text-[10px] font-mono bg-background/50 rounded p-2 overflow-x-auto max-h-[120px] overflow-y-auto" dir="ltr">
                              {JSON.stringify(log.payload, null, 2)}
                            </pre>
                          )}
                        </div>
                      ))}
                    </div>
                  </DetailSection>
                )}

                {/* Product + Subscription side by side */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                  {/* (ج) Product Details */}
                  <DetailSection title="منتجات الطلب" icon={<Package className="h-3.5 w-3.5" />}>
                    <DetailRow label="الباقة" value={orderDetail.order.product_name || orderDetail.plan?.name || '—'} />
                    <DetailRow label="المدة" value={`${orderDetail.order.duration_months} شهر`} />
                    {orderDetail.plan && <DetailRow label="سعر الباقة" value={`${orderDetail.plan.price} ﷼`} />}
                    <Separator className="my-1.5" />
                    <DetailRow label="المبلغ المدفوع" value={orderDetail.order.amount != null ? `${orderDetail.order.amount} ${orderDetail.order.currency || '﷼'}` : '—'} />
                  </DetailSection>

                  {/* (ح) Subscription Data */}
                  {(orderDetail.order.iptv_username || orderDetail.subscription) ? (
                    <DetailSection title="بيانات الاشتراك" icon={<Globe className="h-3.5 w-3.5" />} accent>
                      {orderDetail.order.iptv_username && (
                        <>
                          <DetailRow label="Username" value={orderDetail.order.iptv_username} dir="ltr" copyable small />
                          <DetailRow label="Password" value={orderDetail.order.iptv_password || ''} dir="ltr" copyable small />
                          {orderDetail.order.m3u_url && <DetailRow label="M3U URL" value={orderDetail.order.m3u_url} dir="ltr" copyable small mono />}
                        </>
                      )}
                      {orderDetail.order.subscription_start && <DetailRow label="تاريخ البدء" value={formatFullDate(orderDetail.order.subscription_start)} small />}
                      {orderDetail.order.subscription_end && <DetailRow label="تاريخ الانتهاء" value={formatFullDate(orderDetail.order.subscription_end)} small />}
                      {orderDetail.subscription?.host && <DetailRow label="الهوست" value={orderDetail.subscription.host} dir="ltr" small />}
                    </DetailSection>
                  ) : (
                    <DetailSection title="تغيير الحالة" icon={<Clock className="h-3.5 w-3.5" />}>
                      <Select value={orderDetail.order.status} onValueChange={async (val) => {
                        if (val === orderDetail.order.status) return;
                        if (val === 'completed') await handleApproveOrder(orderDetail.order.id);
                        else if (val === 'cancelled') setRejectDialogOrder(orderDetail.order as any);
                        else await handleQuickStatusChange(orderDetail.order.id, val);
                      }}>
                        <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                        <SelectContent>{statusOptions.map(opt => <SelectItem key={opt.value} value={opt.value} className="text-xs">{opt.label}</SelectItem>)}</SelectContent>
                      </Select>
                    </DetailSection>
                  )}
                </div>

                {/* Quick status change if subscription exists */}
                {(orderDetail.order.iptv_username || orderDetail.subscription) && (
                  <DetailSection title="تغيير الحالة" icon={<Clock className="h-3.5 w-3.5" />}>
                    <Select value={orderDetail.order.status} onValueChange={async (val) => {
                      if (val === orderDetail.order.status) return;
                      if (val === 'completed') await handleApproveOrder(orderDetail.order.id);
                      else if (val === 'cancelled') setRejectDialogOrder(orderDetail.order as any);
                      else await handleQuickStatusChange(orderDetail.order.id, val);
                    }}>
                      <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>{statusOptions.map(opt => <SelectItem key={opt.value} value={opt.value} className="text-xs">{opt.label}</SelectItem>)}</SelectContent>
                    </Select>
                  </DetailSection>
                )}

                <div className="h-4" />
              </div>
            </ScrollArea>
          ) : null}
        </div>
      </div>

      {/* ─── Dialogs (Edit, Create, Delete, Reject) ─── */}

      {/* Edit Order Dialog */}
      <Dialog open={!!editingOrder} onOpenChange={(open) => !open && setEditingOrder(null)}>
        <DialogContent className="max-w-lg" dir="rtl">
          <DialogHeader><DialogTitle>تعديل الطلب #{editingOrder?.salla_order_id}</DialogTitle></DialogHeader>
          <div className="space-y-3 max-h-[60vh] overflow-y-auto">
            {[
              { key: 'salla_order_id', label: 'رقم الطلب' }, { key: 'customer_name', label: 'اسم العميل' },
              { key: 'customer_phone', label: 'رقم الجوال' }, { key: 'product_name', label: 'اسم المنتج' },
              { key: 'amount', label: 'المبلغ', type: 'number' }, { key: 'error_message', label: 'رسالة الخطأ' },
            ].map(({ key, label, type }) => (
              <div key={key} className="space-y-1">
                <label className="text-xs text-muted-foreground">{label}</label>
                <Input type={type || 'text'} value={editOrderForm[key] ?? ''} onChange={e => setEditOrderForm(prev => ({ ...prev, [key]: type === 'number' ? Number(e.target.value) : e.target.value }))} dir={key.includes('phone') ? 'ltr' : 'auto'} />
              </div>
            ))}
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">المدة</label>
              <Select value={String(editOrderForm.duration_months || 1)} onValueChange={val => setEditOrderForm(prev => ({ ...prev, duration_months: Number(val) }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">شهر</SelectItem><SelectItem value="3">3 أشهر</SelectItem>
                  <SelectItem value="6">6 أشهر</SelectItem><SelectItem value="12">سنة</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setEditingOrder(null)}>إلغاء</Button>
            <Button onClick={handleSaveOrder} disabled={saving}>{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : 'حفظ'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create Order Dialog */}
      <Dialog open={showCreateOrder} onOpenChange={setShowCreateOrder}>
        <DialogContent className="max-w-lg" dir="rtl">
          <DialogHeader><DialogTitle>إنشاء طلب يدوي</DialogTitle></DialogHeader>
          <div className="space-y-3 max-h-[60vh] overflow-y-auto">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">العميل *</label>
              <Popover open={customerPopoverOpen} onOpenChange={setCustomerPopoverOpen}>
                <PopoverTrigger asChild>
                  <Button variant="outline" role="combobox" className="w-full justify-between text-right font-normal">
                    {createOrderForm.customer_phone ? `${createOrderForm.customer_name} — ${createOrderForm.customer_phone}` : 'اختر العميل...'}
                    <ChevronsUpDown className="mr-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-full min-w-[340px] p-0" align="start">
                  <div className="p-2 border-b border-border">
                    <Input placeholder="ابحث بالاسم أو رقم الهاتف..." value={customerSearch} onChange={e => setCustomerSearch(e.target.value)} className="h-9" dir="auto" />
                  </div>
                  <div className="max-h-[200px] overflow-y-auto">
                    {filteredCustomers.length === 0 ? (
                      <p className="text-xs text-muted-foreground text-center py-4">لا يوجد عملاء</p>
                    ) : filteredCustomers.map((c, i) => (
                      <button key={`${c.phone}-${i}`} onClick={() => { setCreateOrderForm(p => ({ ...p, customer_name: c.name, customer_phone: c.phone })); setCustomerPopoverOpen(false); setCustomerSearch(''); }} className="w-full flex items-center gap-2 px-3 py-2.5 text-right hover:bg-muted/50 transition-colors">
                        {createOrderForm.customer_phone === c.phone && <Check className="h-4 w-4 text-primary shrink-0" />}
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium truncate">{c.name}</div>
                          <div className="text-xs text-muted-foreground" dir="ltr">{c.phone}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                </PopoverContent>
              </Popover>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">حالة الطلب</label>
              <Select value={createOrderForm.status} onValueChange={val => setCreateOrderForm(p => ({ ...p, status: val }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="completed_manual">مكتمل يدوياً (بيانات يدوية)</SelectItem>
                  <SelectItem value="completed">مكتمل (تفعيل تلقائي)</SelectItem>
                  <SelectItem value="pending">بإنتظار المراجعة</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {createOrderForm.status === 'completed_manual' && (
              <>
                <div className="space-y-1"><label className="text-xs text-muted-foreground">اليوزر *</label><Input value={createOrderForm.username ?? ''} onChange={e => setCreateOrderForm(p => ({ ...p, username: e.target.value }))} dir="ltr" /></div>
                <div className="space-y-1"><label className="text-xs text-muted-foreground">الباسوورد *</label><Input value={createOrderForm.password ?? ''} onChange={e => setCreateOrderForm(p => ({ ...p, password: e.target.value }))} dir="ltr" /></div>
                <Button type="button" variant="outline" size="sm" onClick={handleFetchIptvInfo} disabled={fetchingIptv} className="w-full gap-2">
                  {fetchingIptv ? <Loader2 className="h-4 w-4 animate-spin" /> : <Activity className="h-4 w-4" />}
                  جلب تاريخ الانتهاء والهوست تلقائياً
                </Button>
                {createOrderForm.iptv_expires_at && (
                  <div className="rounded-lg bg-emerald-500/5 border border-emerald-500/20 p-3 space-y-1">
                    <div className="flex justify-between text-xs"><span className="text-muted-foreground">تاريخ الانتهاء</span><span className="font-semibold text-emerald-500">{new Date(createOrderForm.iptv_expires_at).toLocaleDateString('ar-SA')}</span></div>
                    <div className="flex justify-between text-xs"><span className="text-muted-foreground">الهوست</span><span className="font-mono text-[11px]" dir="ltr">{createOrderForm.iptv_host}</span></div>
                    {createOrderForm.iptv_status && <div className="flex justify-between text-xs"><span className="text-muted-foreground">الحالة</span><span>{createOrderForm.iptv_status}</span></div>}
                  </div>
                )}
              </>
            )}
            <div className="space-y-1"><label className="text-xs text-muted-foreground">المبلغ</label><Input type="number" value={createOrderForm.amount ?? ''} onChange={e => setCreateOrderForm(p => ({ ...p, amount: e.target.value === '' ? '' : Number(e.target.value) }))} /></div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setShowCreateOrder(false)}>إلغاء</Button>
            <Button onClick={handleCreateOrder} disabled={saving}>{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : 'إنشاء'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent dir="rtl">
          <AlertDialogHeader><AlertDialogTitle>تأكيد الحذف</AlertDialogTitle><AlertDialogDescription>هل أنت متأكد من حذف الطلب #{deleteTarget?.label}؟</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel>إلغاء</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} disabled={deleting} className="bg-destructive text-destructive-foreground">{deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'حذف'}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Reject Dialog */}
      <Dialog open={!!rejectDialogOrder} onOpenChange={(open) => !open && setRejectDialogOrder(null)}>
        <DialogContent className="max-w-sm" dir="rtl">
          <DialogHeader><DialogTitle>رفض الطلب</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">رفض الطلب <span className="font-mono text-primary">{rejectDialogOrder?.order_number}</span></p>
            <Input value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="سبب الرفض (اختياري)" />
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setRejectDialogOrder(null)}>إلغاء</Button>
            <Button variant="destructive" onClick={handleRejectOrder} disabled={saving}>{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : 'رفض'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Sub-components ───

function DetailSection({ title, icon, accent, children }: { title: string; icon: React.ReactNode; accent?: boolean; children: React.ReactNode }) {
  return (
    <div className={`rounded-lg border p-3 space-y-2 ${accent ? 'border-emerald-500/20 bg-emerald-500/5' : 'border-border/30 bg-card/80'}`}>
      <div className="flex items-center gap-2 mb-1">
        <span className={accent ? 'text-emerald-500' : 'text-muted-foreground'}>{icon}</span>
        <h4 className={`text-xs font-bold ${accent ? 'text-emerald-500' : 'text-muted-foreground'}`}>{title}</h4>
      </div>
      {children}
    </div>
  );
}

function DetailRow({ label, value, dir, copyable, small, mono }: { label: string; value: string; dir?: string; copyable?: boolean; small?: boolean; mono?: boolean }) {
  if (!value) return null;
  return (
    <div className="flex items-center justify-between gap-2">
      <span className={`text-muted-foreground shrink-0 ${small ? 'text-[10px]' : 'text-[11px]'}`}>{label}</span>
      <div className="flex items-center gap-1 min-w-0">
        <span className={`font-medium text-foreground truncate ${small ? 'text-[11px]' : 'text-xs'} ${mono ? 'font-mono' : ''}`} dir={dir}>{value}</span>
        {copyable && <CopyButton text={value} label={label} />}
      </div>
    </div>
  );
}
