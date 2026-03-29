import { useState, useEffect, useCallback } from 'react';
import * as XLSX from 'xlsx';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Loader2, Search, Download, Plus, Pencil, Trash2, UserCircle, Eye, Users, Merge } from 'lucide-react';
import PhoneInput from '@/components/PhoneInput';
import { normalizePhone } from '@/utils/normalizePhone';
import { apiFetch, formatDate, statusBadge, CopyButton, type Customer } from './shared';
import { showBottomToast } from '@/components/ui/BottomToast';

export default function AdminCustomers() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [editForm, setEditForm] = useState<{ name: string; phone: string }>({ name: '', phone: '' });
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; label: string } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteOrderTarget, setDeleteOrderTarget] = useState<{ id: string; label: string } | null>(null);
  const [deletingOrder, setDeletingOrder] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState<{ name: string; phone: string; country_code: string }>({ name: '', phone: '', country_code: 'SA' });
  const [editingSub, setEditingSub] = useState<any>(null);
  const [editSubForm, setEditSubForm] = useState({ username: '', password: '', host: '', expires_at: '' });
  const [savingSub, setSavingSub] = useState(false);
  const [showDuplicates, setShowDuplicates] = useState(false);
  const [duplicates, setDuplicates] = useState<any[]>([]);
  const [loadingDuplicates, setLoadingDuplicates] = useState(false);
  const [mergeTarget, setMergeTarget] = useState<any>(null);
  const [merging, setMerging] = useState(false);

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiFetch('customers');
      setCustomers(data.customers || []);
    } catch { showBottomToast('فشل تحميل العملاء'); }
    setLoading(false);
  }, []);

  useEffect(() => { loadCustomers(); }, [loadCustomers]);

  const filtered = customers.filter(c => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return c.phone.includes(searchQuery) || c.name?.toLowerCase().includes(q) || c.customer_id?.toLowerCase().includes(q);
  });

  const handleSaveCustomer = async () => {
    if (!editingCustomer?.id) return;
    setSaving(true);
    try {
      await apiFetch('update_customer', 'POST', { customer_id: editingCustomer.id, ...editForm });
      showBottomToast('تم التحديث ✅');
      setEditingCustomer(null);
      setSelectedCustomer(null);
      loadCustomers();
    } catch (e: any) { showBottomToast('فشل: ' + e.message); }
    setSaving(false);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiFetch('delete_customer', 'POST', { customer_id: deleteTarget.id });
      showBottomToast('تم الحذف ✅');
      setDeleteTarget(null);
      setSelectedCustomer(null);
      loadCustomers();
    } catch (e: any) { showBottomToast('فشل: ' + e.message); }
    setDeleting(false);
  };

  const handleDeleteOrder = async () => {
    if (!deleteOrderTarget) return;
    setDeletingOrder(true);
    try {
      await apiFetch('delete_subscription', 'POST', { subscription_id: deleteOrderTarget.id });
      showBottomToast('تم حذف الاشتراك ✅');
      setDeleteOrderTarget(null);
      loadCustomers();
      // Refresh selected customer
      if (selectedCustomer) {
        const data = await apiFetch('customers');
        const updated = (data.customers || []).find((c: Customer) => c.phone === selectedCustomer.phone);
        if (updated) setSelectedCustomer(updated);
      }
    } catch (e: any) { showBottomToast('فشل: ' + e.message); }
    setDeletingOrder(false);
  };

  const handleCreate = async () => {
    setSaving(true);
    try {
      const phoneResult = normalizePhone(createForm.phone, createForm.country_code);
      if (!phoneResult.valid || !phoneResult.normalized) {
        showBottomToast(phoneResult.error || 'الرقم غير صحيح');
        setSaving(false);
        return;
      }
      await apiFetch('create_customer', 'POST', { name: createForm.name, phone: phoneResult.normalized });
      showBottomToast('تم الإضافة ✅');
      setShowCreate(false);
      setCreateForm({ name: '', phone: '', country_code: 'SA' });
      loadCustomers();
    } catch (e: any) { showBottomToast('فشل: ' + e.message); }
    setSaving(false);
  };

  const handleSaveSub = async () => {
    if (!editingSub) return;
    setSavingSub(true);
    try {
      await apiFetch('update_subscription', 'POST', {
        subscription_id: editingSub.id,
        username: editSubForm.username,
        password: editSubForm.password,
        host: editSubForm.host,
        expires_at: editSubForm.expires_at ? new Date(editSubForm.expires_at).toISOString() : undefined,
      });
      showBottomToast('تم تحديث الاشتراك ✅');
      setEditingSub(null);
      // Refresh
      const data = await apiFetch('customers');
      const updated = (data.customers || []).find((c: Customer) => c.phone === selectedCustomer?.phone);
      if (updated) setSelectedCustomer(updated);
      loadCustomers();
    } catch (e: any) { showBottomToast('فشل: ' + e.message); }
    setSavingSub(false);
  };

  const exportToExcel = () => {
    if (filtered.length === 0) { showBottomToast('لا توجد بيانات'); return; }
    const rows = filtered.map(c => ({ 'المعرّف': c.customer_id || '', 'الاسم': c.name || '', 'الجوال': c.phone, 'الدولة': c.country || '', 'اشتراكات': c.total_subs, 'نشطة': c.active_subs }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Customers');
    XLSX.writeFile(wb, `customers-${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;

  // Customer detail view
  if (selectedCustomer) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" size="sm" onClick={() => setSelectedCustomer(null)} className="gap-2">← رجوع</Button>
        <Card className="border-border/30 bg-card/80">
          <CardHeader>
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center"><UserCircle className="h-7 w-7 text-primary" /></div>
              <div className="flex-1">
                <CardTitle>{selectedCustomer.name || 'بدون اسم'}</CardTitle>
                {selectedCustomer.customer_id && <div className="flex items-center gap-1 mt-1"><span className="font-mono text-xs text-primary bg-primary/10 px-2 py-0.5 rounded">{selectedCustomer.customer_id}</span><CopyButton text={selectedCustomer.customer_id} label="المعرّف" /></div>}
                <p className="font-mono text-sm text-muted-foreground mt-1" dir="ltr">{selectedCustomer.phone}</p>
                <p className="text-xs text-muted-foreground">{selectedCustomer.total_subs} اشتراك • {selectedCustomer.active_subs} نشط</p>
              </div>
              {selectedCustomer.id && (
                <div className="flex gap-1">
                  <Button variant="outline" size="sm" onClick={() => { setEditForm({ name: selectedCustomer.name || '', phone: selectedCustomer.phone }); setEditingCustomer(selectedCustomer); }}><Pencil className="h-3 w-3" /></Button>
                  <Button variant="outline" size="sm" className="text-destructive" onClick={() => setDeleteTarget({ id: selectedCustomer.id!, label: selectedCustomer.name || selectedCustomer.phone })}><Trash2 className="h-3 w-3" /></Button>
                </div>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="grid grid-cols-2 gap-2 text-sm">
              {[
                { label: 'نوع الجهاز', value: selectedCustomer.device_type },
                { label: 'نظام التشغيل', value: selectedCustomer.device_os },
                { label: 'الدولة', value: selectedCustomer.country },
                { label: 'المدينة', value: selectedCustomer.city },
                { label: 'IP', value: selectedCustomer.ip_address },
                { label: 'التسجيل', value: selectedCustomer.created_at ? formatDate(selectedCustomer.created_at) : null },
              ].filter(i => i.value).map(({ label, value }) => (
                <div key={label} className="p-2 rounded bg-muted/30">
                  <span className="text-xs text-muted-foreground block">{label}</span>
                  <span className="text-xs font-mono" dir="ltr">{value}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {selectedCustomer.subscriptions.length === 0 ? (
          <Card className="border-border/30 bg-card/80 text-center py-8"><CardContent><p className="text-muted-foreground">لا توجد اشتراكات</p></CardContent></Card>
        ) : selectedCustomer.subscriptions.map(sub => (
          <Card key={sub.id} className="border-border/30 bg-card/80">
            <CardContent className="p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold">{sub.package_name}</h3>
                <div className="flex items-center gap-2">
                  {statusBadge(sub.status)}
                  <Button variant="outline" size="sm" className="h-7 px-2" onClick={() => {
                    setEditingSub(sub);
                    setEditSubForm({
                      username: sub.username || '',
                      password: sub.password || '',
                      host: sub.host || '',
                      expires_at: sub.expires_at ? sub.expires_at.slice(0, 10) : '',
                    });
                  }}>
                    <Pencil className="h-3 w-3" />
                  </Button>
                  <Button variant="outline" size="sm" className="text-destructive h-7 px-2" onClick={() => setDeleteOrderTarget({ id: sub.id, label: sub.package_name || sub.username })}>
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm">
                {[
                  { label: 'Username', value: sub.username, copy: true },
                  { label: 'Password', value: sub.password, copy: true },
                  { label: 'السيرفر', value: sub.host },
                  { label: 'المدة', value: `${sub.duration_months} شهر` },
                  { label: 'التفعيل', value: sub.activated_at ? formatDate(sub.activated_at) : '-' },
                  { label: 'الانتهاء', value: sub.expires_at ? formatDate(sub.expires_at) : '-' },
                ].map(({ label, value, copy }) => (
                  <div key={label} className="p-2 rounded bg-muted/30 flex items-center justify-between">
                    <div><span className="text-xs text-muted-foreground block">{label}</span><span className="font-mono text-xs" dir="ltr">{value || '-'}</span></div>
                    {copy && value && value !== '-' && <CopyButton text={value} label={label} />}
                  </div>
                ))}
              </div>
              {sub.m3u_link && (
                <div className="p-2 rounded bg-muted/30 flex items-center justify-between">
                  <div className="min-w-0 flex-1"><span className="text-xs text-muted-foreground block mb-1">M3U</span><span className="font-mono text-xs break-all" dir="ltr">{sub.m3u_link}</span></div>
                  <CopyButton text={sub.m3u_link} label="M3U" />
                </div>
              )}
            </CardContent>
          </Card>
        ))}

        {/* Edit dialog */}
        <Dialog open={!!editingCustomer} onOpenChange={(open) => !open && setEditingCustomer(null)}>
          <DialogContent className="max-w-sm" dir="rtl">
            <DialogHeader><DialogTitle>تعديل العميل</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div className="space-y-1"><label className="text-xs text-muted-foreground">الاسم</label><Input value={editForm.name} onChange={e => setEditForm(p => ({ ...p, name: e.target.value }))} /></div>
              <div className="space-y-1"><label className="text-xs text-muted-foreground">الجوال</label><Input value={editForm.phone} onChange={e => setEditForm(p => ({ ...p, phone: e.target.value }))} dir="ltr" /></div>
            </div>
            <DialogFooter className="gap-2">
              <Button variant="outline" onClick={() => setEditingCustomer(null)}>إلغاء</Button>
              <Button onClick={handleSaveCustomer} disabled={saving}>{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : 'حفظ'}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Delete */}
        <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
          <AlertDialogContent dir="rtl">
            <AlertDialogHeader><AlertDialogTitle>تأكيد الحذف</AlertDialogTitle><AlertDialogDescription>حذف العميل "{deleteTarget?.label}"؟</AlertDialogDescription></AlertDialogHeader>
            <AlertDialogFooter className="gap-2">
              <AlertDialogCancel>إلغاء</AlertDialogCancel>
              <AlertDialogAction onClick={handleDelete} disabled={deleting} className="bg-destructive text-destructive-foreground">{deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'حذف'}</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Delete Order/Subscription */}
        <AlertDialog open={!!deleteOrderTarget} onOpenChange={(open) => !open && setDeleteOrderTarget(null)}>
          <AlertDialogContent dir="rtl">
            <AlertDialogHeader><AlertDialogTitle>تأكيد حذف الاشتراك</AlertDialogTitle><AlertDialogDescription>هل أنت متأكد من حذف هذا الاشتراك "{deleteOrderTarget?.label}"؟</AlertDialogDescription></AlertDialogHeader>
            <AlertDialogFooter className="gap-2">
              <AlertDialogCancel>إلغاء</AlertDialogCancel>
              <AlertDialogAction onClick={handleDeleteOrder} disabled={deletingOrder} className="bg-destructive text-destructive-foreground">{deletingOrder ? <Loader2 className="h-4 w-4 animate-spin" /> : 'حذف'}</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Edit Subscription */}
        <Dialog open={!!editingSub} onOpenChange={(open) => !open && setEditingSub(null)}>
          <DialogContent className="max-w-sm" dir="rtl">
            <DialogHeader><DialogTitle>تعديل الاشتراك</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div className="space-y-1"><label className="text-xs text-muted-foreground">Username</label><Input value={editSubForm.username} onChange={e => setEditSubForm(p => ({ ...p, username: e.target.value }))} dir="ltr" /></div>
              <div className="space-y-1"><label className="text-xs text-muted-foreground">Password</label><Input value={editSubForm.password} onChange={e => setEditSubForm(p => ({ ...p, password: e.target.value }))} dir="ltr" /></div>
              <div className="space-y-1"><label className="text-xs text-muted-foreground">Host</label><Input value={editSubForm.host} onChange={e => setEditSubForm(p => ({ ...p, host: e.target.value }))} dir="ltr" /></div>
              <div className="space-y-1"><label className="text-xs text-muted-foreground">تاريخ الانتهاء</label><Input type="date" value={editSubForm.expires_at} onChange={e => setEditSubForm(p => ({ ...p, expires_at: e.target.value }))} dir="ltr" /></div>
            </div>
            <DialogFooter className="gap-2">
              <Button variant="outline" onClick={() => setEditingSub(null)}>إلغاء</Button>
              <Button onClick={handleSaveSub} disabled={savingSub}>{savingSub ? <Loader2 className="h-4 w-4 animate-spin" /> : 'حفظ'}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  // Customer list view
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <p className="text-sm text-muted-foreground">{filtered.length} عميل</p>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" className="gap-2" onClick={async () => {
            setShowDuplicates(true);
            setLoadingDuplicates(true);
            try {
              const data = await apiFetch('find_duplicates');
              setDuplicates(data.duplicates || []);
            } catch { showBottomToast('فشل البحث عن المكررات'); }
            setLoadingDuplicates(false);
          }}><Merge className="h-4 w-4" /> المكررات</Button>
          <Button variant="outline" size="sm" className="gap-2" onClick={() => setShowCreate(true)}><Plus className="h-4 w-4" /> إضافة</Button>
          <Button variant="outline" size="sm" className="gap-2" onClick={exportToExcel}><Download className="h-4 w-4" /> تصدير</Button>
        </div>
      </div>

      <div className="relative">
        <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder="ابحث بالاسم أو الرقم..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="pr-10" dir="auto" />
      </div>

      <div className="grid gap-3">
        {filtered.map(customer => (
          <Card key={customer.phone} className="border-border/30 bg-card/80 hover:bg-card/90 cursor-pointer transition-colors" onClick={() => setSelectedCustomer(customer)}>
            <CardContent className="p-4 flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center"><UserCircle className="h-5 w-5 text-primary" /></div>
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold">{customer.name || 'بدون اسم'}</p>
                    {customer.customer_id && <span className="font-mono text-[10px] text-primary bg-primary/10 px-1.5 py-0.5 rounded">{customer.customer_id}</span>}
                  </div>
                  <p className="font-mono text-xs text-muted-foreground" dir="ltr">{customer.phone}</p>
                </div>
              </div>
              <div className="flex flex-col items-end gap-1">
                {customer.active_subs > 0 ? <Badge className="bg-emerald-600">نشط ({customer.active_subs})</Badge> : customer.total_subs > 0 ? <Badge variant="secondary">غير نشط</Badge> : <Badge variant="outline" className="text-muted-foreground">جديد</Badge>}
                <Eye className="h-4 w-4 text-muted-foreground" />
              </div>
            </CardContent>
          </Card>
        ))}
        {filtered.length === 0 && <Card className="border-border/30 bg-card/80 text-center py-12"><CardContent><Users className="h-12 w-12 mx-auto text-muted-foreground/30 mb-3" /><p className="text-muted-foreground">لا يوجد عملاء</p></CardContent></Card>}
      </div>

      {/* Create dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-sm" dir="rtl">
          <DialogHeader><DialogTitle>إضافة عميل</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1"><label className="text-xs text-muted-foreground">الاسم *</label><Input value={createForm.name} onChange={e => setCreateForm(p => ({ ...p, name: e.target.value }))} /></div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">الجوال *</label>
              <PhoneInput value={createForm.phone} country={createForm.country_code} onChange={(val, c) => setCreateForm(p => ({ ...p, phone: val, country_code: c }))} placeholder="رقم الواتس" />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setShowCreate(false)}>إلغاء</Button>
            <Button onClick={handleCreate} disabled={saving}>{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : 'إضافة'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Duplicates Dialog */}
      <Dialog open={showDuplicates} onOpenChange={setShowDuplicates}>
        <DialogContent className="max-w-md max-h-[80vh] overflow-y-auto" dir="rtl">
          <DialogHeader><DialogTitle>العملاء المكررون</DialogTitle></DialogHeader>
          {loadingDuplicates ? (
            <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
          ) : duplicates.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">لا توجد حسابات مكررة ✅</p>
          ) : (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">{duplicates.length} مجموعة مكررة</p>
              {duplicates.map((group, i) => (
                <Card key={group.key} className="border-border/30">
                  <CardContent className="p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono text-muted-foreground">...{group.key}</span>
                      <Badge variant="destructive">{group.customers.length} مكرر</Badge>
                    </div>
                    {group.customers.map((c: any) => (
                      <div key={c.id} className="flex items-center justify-between text-sm bg-muted/30 rounded p-2">
                        <div>
                          <p className="font-semibold">{c.name || 'بدون اسم'}</p>
                          <p className="font-mono text-xs text-muted-foreground" dir="ltr">{c.phone}</p>
                        </div>
                        <span className="text-[10px] text-muted-foreground">{c.created_at?.slice(0, 10)}</span>
                      </div>
                    ))}
                    <Button
                      size="sm"
                      variant="outline"
                      className="w-full gap-2"
                      onClick={() => setMergeTarget(group)}
                    >
                      <Merge className="h-3 w-3" /> دمج
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Merge Confirmation */}
      <AlertDialog open={!!mergeTarget} onOpenChange={(open) => !open && setMergeTarget(null)}>
        <AlertDialogContent dir="rtl">
          <AlertDialogHeader>
            <AlertDialogTitle>تأكيد الدمج</AlertDialogTitle>
            <AlertDialogDescription>
              سيتم دمج {mergeTarget?.customers?.length || 0} حسابات في حساب واحد. سيتم الاحتفاظ بالحساب الأقدم ونقل جميع الاشتراكات والطلبات إليه. هذا الإجراء لا يمكن التراجع عنه.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel>إلغاء</AlertDialogCancel>
            <AlertDialogAction
              disabled={merging}
              className="bg-destructive text-destructive-foreground"
              onClick={async () => {
                if (!mergeTarget) return;
                setMerging(true);
                try {
                  const sorted = [...mergeTarget.customers].sort((a: any, b: any) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
                  const keepId = sorted[0].id;
                  const mergeIds = sorted.slice(1).map((c: any) => c.id);
                  await apiFetch('merge_customers', 'POST', { keep_id: keepId, merge_ids: mergeIds });
                  showBottomToast('تم الدمج بنجاح ✅');
                  setMergeTarget(null);
                  // Refresh duplicates
                  const data = await apiFetch('find_duplicates');
                  setDuplicates(data.duplicates || []);
                  loadCustomers();
                } catch (e: any) { showBottomToast('فشل الدمج: ' + e.message); }
                setMerging(false);
              }}
            >
              {merging ? <Loader2 className="h-4 w-4 animate-spin" /> : 'دمج'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
