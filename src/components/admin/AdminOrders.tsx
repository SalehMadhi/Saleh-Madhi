import { useState, useEffect, useCallback, useMemo } from 'react';
import * as XLSX from 'xlsx';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { toast } from 'sonner';
import {
  Loader2, Search, Download, Plus, Pencil, Trash2, Activity,
  CheckCircle, ChevronLeft, ChevronRight, ChevronsUpDown, Check
} from 'lucide-react';
import { apiFetch, formatDate, paymentMethodLabel, statusBadge, statusOptions, CopyButton, type Order } from './shared';

const PAGE_SIZE = 10;

interface SimpleCustomer {
  name: string;
  phone: string;
}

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
  const [selectedOrderDetail, setSelectedOrderDetail] = useState<Order | null>(null);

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
  // Load customers list for dropdown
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
      if (d?.auto_approve_methods) {
        setAutoApproveMethods(d.auto_approve_methods);
      }
    }).catch(() => {});
  }, []);

  const handleToggleAutoApprove = async (checked: boolean) => {
    setAutoApproveLoading(true);
    try {
      await apiFetch('update_admin_settings', 'POST', { auto_approve: checked });
      setAutoApprove(checked);
      toast.success(checked ? 'تم تفعيل التفعيل التلقائي (سيرفر) ⚡' : 'تم إيقاف التفعيل التلقائي');
    } catch (e: any) {
      toast.error('فشل: ' + e.message);
    }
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
        setCreateOrderForm(p => ({
          ...p,
          iptv_host: data.host || 'http://supr4k.org',
          iptv_expires_at: data.expires_at,
          iptv_status: data.status || '',
        }));
        toast.success('تم جلب البيانات ✅');
      } else {
        toast.error('لم يتم العثور على بيانات');
      }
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
      await apiFetch('create_order', 'POST', {
        ...createOrderForm,
        amount: createOrderForm.amount === '' ? null : createOrderForm.amount,
      });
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

  return (
    <div className="space-y-4">
      {/* Auto-approve toggle */}
      <div className="space-y-2">
        <div className="flex items-center justify-between p-3 rounded-lg border border-border/30 bg-card/80">
          <div className="flex items-center gap-3">
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${autoApprove ? 'bg-emerald-500/10' : 'bg-muted/30'}`}>
              <Activity className={`h-4 w-4 ${autoApprove ? 'text-emerald-500' : 'text-muted-foreground'}`} />
            </div>
            <div>
              <p className="text-sm font-semibold">التفعيل التلقائي (سيرفر)</p>
              <p className="text-xs text-muted-foreground">
                {autoApprove ? 'يعمل 24/7 — كل دقيقة يفعّل الطلبات الجديدة تلقائياً' : 'الطلبات تنتظر المراجعة اليدوية'}
              </p>
            </div>
          </div>
          <Switch checked={autoApprove} onCheckedChange={handleToggleAutoApprove} disabled={autoApproveLoading} />
        </div>

        {/* Per-method auto-approve toggles */}
        {autoApprove && (
          <div className="rounded-lg border border-border/20 bg-muted/5 p-3 space-y-2">
            <p className="text-[11px] font-semibold text-muted-foreground mb-2">التفعيل التلقائي حسب وسيلة الدفع</p>
            {[
              { id: 'tamara', label: 'تمارا' },
              { id: 'paypal', label: 'PayPal' },
              { id: 'bank_transfer', label: 'تحويل بنكي' },
            ].map(pm => (
              <div key={pm.id} className="flex items-center justify-between py-1">
                <span className="text-xs font-medium">{pm.label}</span>
                <Switch
                  checked={autoApproveMethods[pm.id] ?? false}
                  onCheckedChange={(v) => handleToggleMethodAutoApprove(pm.id, v)}
                />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Filters & search */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex gap-2 flex-wrap">
          {[{ id: 'all', label: 'الكل' }, { id: 'completed', label: 'مكتمل' }, { id: 'completed_manual', label: 'مكتمل يدوياً' }, { id: 'renewal_completed', label: 'تمديد مكتمل' }, { id: 'renewal_failed', label: 'فشل التمديد' }, { id: 'pending', label: 'بإنتظار' }, { id: 'cancelled', label: 'ملغي' }].map(f => (
            <Button key={f.id} variant={orderFilter === f.id ? 'default' : 'outline'} size="sm" onClick={() => { setOrderFilter(f.id); setPage(0); }}>{f.label}</Button>
          ))}
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" className="gap-2" onClick={() => setShowCreateOrder(true)}><Plus className="h-4 w-4" /> إضافة</Button>
          <Button variant="outline" size="sm" className="gap-2" onClick={exportOrdersToExcel}><Download className="h-4 w-4" /> تصدير</Button>
        </div>
      </div>

      <div className="relative">
        <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder="ابحث بالاسم أو الرقم أو رقم الطلب..." value={searchQuery} onChange={e => { setSearchQuery(e.target.value); setPage(0); }} className="pr-10" dir="auto" />
      </div>

      {/* Orders table */}
      {loading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
      ) : (
        <Card className="border-border/30 bg-card/80 overflow-hidden">
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-right">رقم الطلب</TableHead>
                    <TableHead className="text-right">العميل</TableHead>
                    <TableHead className="text-right">المبلغ</TableHead>
                    <TableHead className="text-right">وسيلة الدفع</TableHead>
                    <TableHead className="text-right">الحالة</TableHead>
                    <TableHead className="text-right">التاريخ</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {orders.map(order => (
                    <TableRow key={order.id} className="cursor-pointer hover:bg-muted/30" onClick={() => setSelectedOrderDetail(order)}>
                      <TableCell>
                        <div className="font-mono text-xs font-bold text-primary">{order.order_number || '-'}</div>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm">{order.customer_name || '-'}</div>
                        <div className="text-xs text-muted-foreground" dir="ltr">{order.customer_phone}</div>
                      </TableCell>
                      <TableCell>{order.amount != null ? `${order.amount} ر.س` : '-'}</TableCell>
                      <TableCell><span className="text-xs">{paymentMethodLabel(order.payment_method)}</span></TableCell>
                      <TableCell>{statusBadge(order.status)}</TableCell>
                      <TableCell className="text-xs whitespace-nowrap">{formatDate(order.created_at)}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1" onClick={e => e.stopPropagation()}>
                          <Select value={order.status} onValueChange={async (val) => {
                            if (val === order.status) return;
                            if (val === 'completed') await handleApproveOrder(order.id);
                            else if (val === 'cancelled') setRejectDialogOrder(order);
                            else await handleQuickStatusChange(order.id, val);
                          }}>
                            <SelectTrigger className="h-7 w-[120px] text-xs"><SelectValue /></SelectTrigger>
                            <SelectContent>{statusOptions.map(opt => <SelectItem key={opt.value} value={opt.value} className="text-xs">{opt.label}</SelectItem>)}</SelectContent>
                          </Select>
                          {approving === order.id && <Loader2 className="h-3 w-3 animate-spin text-primary" />}
                          <Button size="sm" variant="ghost" onClick={() => openEditOrder(order)} className="h-7 w-7 p-0"><Pencil className="h-3 w-3" /></Button>
                          <Button size="sm" variant="ghost" onClick={() => setDeleteTarget({ id: order.id, label: order.order_number || order.salla_order_id })} className="h-7 w-7 p-0 text-destructive"><Trash2 className="h-3 w-3" /></Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                  {orders.length === 0 && <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground py-8">لا توجد طلبات</TableCell></TableRow>}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(p => p - 1)}>
            <ChevronRight className="h-4 w-4" />
          </Button>
          {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => {
            const p = totalPages <= 7 ? i : page <= 3 ? i : page >= totalPages - 4 ? totalPages - 7 + i : page - 3 + i;
            return (
              <Button key={p} variant={page === p ? 'default' : 'outline'} size="sm" className="w-8 h-8 p-0" onClick={() => setPage(p)}>
                {p + 1}
              </Button>
            );
          })}
          <Button variant="outline" size="sm" disabled={page >= totalPages - 1} onClick={() => setPage(p => p + 1)}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
        </div>
      )}

      {/* Order Detail Dialog */}
      <Dialog open={!!selectedOrderDetail} onOpenChange={(open) => !open && setSelectedOrderDetail(null)}>
        <DialogContent className="max-w-lg" dir="rtl">
          <DialogHeader><DialogTitle>طلب #{selectedOrderDetail?.order_number}</DialogTitle></DialogHeader>
          {selectedOrderDetail && (
            <div className="space-y-4 max-h-[65vh] overflow-y-auto">
              <div className="space-y-2">
                {[
                  { l: 'العميل', v: selectedOrderDetail.customer_name },
                  { l: 'الجوال', v: selectedOrderDetail.customer_phone },
                  { l: 'الباقة', v: selectedOrderDetail.product_name },
                  { l: 'المبلغ', v: selectedOrderDetail.amount != null ? `${selectedOrderDetail.amount} ﷼` : '—' },
                  { l: 'وسيلة الدفع', v: paymentMethodLabel(selectedOrderDetail.payment_method) },
                ].map(({ l, v }) => (
                  <div key={l} className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground text-xs">{l}</span>
                    <span className="font-medium text-xs">{v || '—'}</span>
                  </div>
                ))}
              </div>
              {(selectedOrderDetail.status === 'completed' || selectedOrderDetail.status === 'completed_manual') && selectedOrderDetail.iptv_username && (
                <div className="rounded-lg bg-emerald-500/5 border border-emerald-500/20 p-4 space-y-3">
                  <p className="text-xs font-semibold text-emerald-500">بيانات الاشتراك</p>
                  {[
                    { label: 'Username', value: selectedOrderDetail.iptv_username },
                    { label: 'Password', value: selectedOrderDetail.iptv_password || '' },
                    { label: 'M3U URL', value: selectedOrderDetail.m3u_url || '' },
                  ].filter(i => i.value).map(({ label, value }) => (
                    <div key={label} className="space-y-1">
                      <div className="text-[10px] text-muted-foreground">{label}</div>
                      <div className="flex items-center gap-2">
                        <code className="flex-1 text-xs font-mono bg-muted/30 rounded px-2 py-1 break-all" dir="ltr">{value}</code>
                        <CopyButton text={value} label={label} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {selectedOrderDetail.receipt_url && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-muted-foreground">إيصال التحويل</p>
                  <img src={selectedOrderDetail.receipt_url} alt="إيصال" className="w-full max-h-[200px] object-contain rounded-lg border border-border" />
                </div>
              )}
              {selectedOrderDetail.status === 'pending' && (
                <div className="grid grid-cols-2 gap-2 pt-2">
                  <Button onClick={() => { handleApproveOrder(selectedOrderDetail.id); setSelectedOrderDetail(null); }} className="bg-emerald-600 hover:bg-emerald-700">
                    {approving === selectedOrderDetail.id ? <Loader2 className="h-4 w-4 animate-spin" /> : '✅ تفعيل'}
                  </Button>
                  <Button variant="destructive" onClick={() => { setRejectDialogOrder(selectedOrderDetail); setSelectedOrderDetail(null); }}>إلغاء</Button>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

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
            {/* Customer searchable dropdown */}
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">العميل *</label>
              <Popover open={customerPopoverOpen} onOpenChange={setCustomerPopoverOpen}>
                <PopoverTrigger asChild>
                  <Button variant="outline" role="combobox" className="w-full justify-between text-right font-normal">
                    {createOrderForm.customer_phone
                      ? `${createOrderForm.customer_name} — ${createOrderForm.customer_phone}`
                      : 'اختر العميل...'}
                    <ChevronsUpDown className="mr-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-full min-w-[340px] p-0" align="start">
                  <div className="p-2 border-b border-border">
                    <Input
                      placeholder="ابحث بالاسم أو رقم الهاتف..."
                      value={customerSearch}
                      onChange={e => setCustomerSearch(e.target.value)}
                      className="h-9"
                      dir="auto"
                    />
                  </div>
                  <div className="max-h-[200px] overflow-y-auto">
                    {filteredCustomers.length === 0 ? (
                      <p className="text-xs text-muted-foreground text-center py-4">لا يوجد عملاء</p>
                    ) : filteredCustomers.map((c, i) => (
                      <button
                        key={`${c.phone}-${i}`}
                        onClick={() => {
                          setCreateOrderForm(p => ({ ...p, customer_name: c.name, customer_phone: c.phone }));
                          setCustomerPopoverOpen(false);
                          setCustomerSearch('');
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2.5 text-right hover:bg-muted/50 transition-colors"
                      >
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

            {/* Status select */}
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

            {/* Username & Password - required for completed_manual */}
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
