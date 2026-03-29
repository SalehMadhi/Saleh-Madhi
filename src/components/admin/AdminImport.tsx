import { useState, useRef } from 'react';
import * as XLSX from 'xlsx';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Upload, FileSpreadsheet, CheckCircle, AlertTriangle, Loader2, X, Download, SkipForward } from 'lucide-react';
import { apiFetch } from './shared';
import { normalizePhone } from '@/lib/phoneUtils';
import {
import { showBottomToast } from '@/components/ui/BottomToast';
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';

interface ParsedRow {
  customer_name: string;
  customer_phone: string;
  order_number: string;
  platform_name: string;
  username: string;
  password: string;
  host: string;
  m3u_url: string;
  subscription_date: string;
  expiry_date: string;
  error?: string;
}

interface ImportResult {
  new_customers: number;
  existing_customers: number;
  orders_added: number;
  skipped_duplicates: number;
  errors: { row: number; phone: string; reason: string }[];
}

const EXPECTED_COLUMNS = [
  'اسم العميل',
  'رقم هاتف العميل',
  'رقم طلب العميل',
  'اسم المنصة',
  'اسم المستخدم (User)',
  'كلمة المرور (Password)',
  'رابط الهوست (Host)',
  'رابط M3U',
  'تاريخ الاشتراك',
  'تاريخ الانتهاء',
];

function parseDate(val: any): string {
  if (!val) return '';
  if (typeof val === 'number') {
    const d = new Date((val - 25569) * 86400 * 1000);
    return d.toISOString();
  }
  const d = new Date(val);
  return isNaN(d.getTime()) ? '' : d.toISOString();
}

export default function AdminImport() {
  const [file, setFile] = useState<File | null>(null);
  const [parsedRows, setParsedRows] = useState<ParsedRow[]>([]);
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState<'idle' | 'parsing' | 'confirm' | 'importing' | 'done'>('idle');
  const [result, setResult] = useState<ImportResult | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const handleFile = (f: File) => {
    setFile(f);
    setStage('parsing');
    setProgress(30);
    setParsedRows([]);
    setResult(null);

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target!.result as ArrayBuffer);
        const wb = XLSX.read(data, { type: 'array' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const json: any[] = XLSX.utils.sheet_to_json(ws, { defval: '' });

        setProgress(80);

        const rows: ParsedRow[] = json.map((row) => {
          const keys = Object.keys(row);
          const name = String(row[keys[0]] || '').trim();
          const rawPhone = String(row[keys[1]] || '').trim();
          const orderNum = String(row[keys[2]] || '').trim();
          const platform = String(row[keys[3]] || '').trim();
          const user = String(row[keys[4]] || '').trim();
          const pass = String(row[keys[5]] || '').trim();
          const host = String(row[keys[6]] || '').trim();
          const m3u = String(row[keys[7]] || '').trim();
          const subDate = parseDate(row[keys[8]]);
          const expDate = parseDate(row[keys[9]]);

          const phoneResult = normalizePhone(rawPhone);
          let error: string | undefined;
          if (!phoneResult.isValid) {
            error = `رقم غير صحيح: ${rawPhone}`;
          }

          return {
            customer_name: name,
            customer_phone: phoneResult.isValid ? phoneResult.normalized : rawPhone,
            order_number: orderNum,
            platform_name: platform,
            username: user,
            password: pass,
            host: host,
            m3u_url: m3u,
            subscription_date: subDate,
            expiry_date: expDate,
            error,
          };
        });

        setParsedRows(rows);
        setProgress(100);
        setStage('idle');
      } catch (err: any) {
        showBottomToast('فشل قراءة الملف: ' + err.message);
        setStage('idle');
        setProgress(0);
      }
    };
    reader.readAsArrayBuffer(f);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const f = e.dataTransfer.files[0];
    if (f) handleFile(f);
  };

  const validRows = parsedRows.filter(r => !r.error);
  const errorRows = parsedRows.filter(r => r.error);
  const rowsWithCreds = validRows.filter(r => r.username && r.password);

  const handleImportClick = () => {
    if (validRows.length === 0) {
      showBottomToast('لا توجد صفوف صالحة للاستيراد');
      return;
    }
    setShowConfirm(true);
  };

  const startImport = async () => {
    setShowConfirm(false);
    setImporting(true);
    setStage('importing');
    setProgress(0);

    const BATCH_SIZE = 20;
    const totalBatches = Math.ceil(validRows.length / BATCH_SIZE);
    let totalResult: ImportResult = { new_customers: 0, existing_customers: 0, orders_added: 0, skipped_duplicates: 0, errors: [] };

    for (let i = 0; i < totalBatches; i++) {
      const batch = validRows.slice(i * BATCH_SIZE, (i + 1) * BATCH_SIZE);
      try {
        const res = await apiFetch('import_customers', 'POST', { rows: batch });
        totalResult.new_customers += res.new_customers || 0;
        totalResult.existing_customers += res.existing_customers || 0;
        totalResult.orders_added += res.orders_added || 0;
        totalResult.skipped_duplicates += res.skipped_duplicates || 0;
        if (res.errors) totalResult.errors.push(...res.errors);
      } catch (e: any) {
        showBottomToast(`فشل دفعة ${i + 1}: ${e.message}`);
      }
      setProgress(Math.round(((i + 1) / totalBatches) * 100));
    }

    errorRows.forEach((r, idx) => {
      totalResult.errors.push({ row: idx + 1, phone: r.customer_phone, reason: r.error || 'رقم غير صحيح' });
    });

    setResult(totalResult);
    setStage('done');
    setImporting(false);
  };

  const reset = () => {
    setFile(null);
    setParsedRows([]);
    setResult(null);
    setStage('idle');
    setProgress(0);
  };

  const downloadTemplate = () => {
    const ws = XLSX.utils.aoa_to_sheet([EXPECTED_COLUMNS]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Template');
    XLSX.writeFile(wb, 'import-template.xlsx');
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">استيراد العملاء</h2>
        <Button variant="outline" size="sm" onClick={downloadTemplate} className="gap-2">
          <Download className="h-4 w-4" /> تحميل القالب
        </Button>
      </div>

      {/* File upload area */}
      {!file && (
        <Card
          className={`border-2 border-dashed transition-colors cursor-pointer ${dragOver ? 'border-primary bg-primary/5' : 'border-border/50 hover:border-primary/50'}`}
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          onClick={() => fileRef.current?.click()}
        >
          <CardContent className="py-12 text-center space-y-4">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-primary/10 flex items-center justify-center">
              <Upload className="h-8 w-8 text-primary" />
            </div>
            <div>
              <p className="font-semibold">اسحب الملف هنا أو اضغط للاختيار</p>
              <p className="text-sm text-muted-foreground mt-1">Excel (.xlsx, .xls) أو CSV</p>
            </div>
          </CardContent>
        </Card>
      )}
      <input
        ref={fileRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        className="hidden"
        onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
      />

      {/* Parsing progress */}
      {stage === 'parsing' && (
        <Card className="border-border/30 bg-card/80">
          <CardContent className="py-6 space-y-3">
            <div className="flex items-center gap-3">
              <Loader2 className="h-5 w-5 animate-spin text-primary" />
              <span className="text-sm font-medium">جارٍ تحميل الملف...</span>
            </div>
            <Progress value={progress} className="h-2" />
          </CardContent>
        </Card>
      )}

      {/* File loaded - show preview */}
      {file && parsedRows.length > 0 && stage !== 'importing' && stage !== 'done' && (
        <>
          <Card className="border-border/30 bg-card/80">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <FileSpreadsheet className="h-5 w-5 text-primary" />
                  <div>
                    <CardTitle className="text-sm">{file.name}</CardTitle>
                    <p className="text-xs text-muted-foreground mt-0.5">{parsedRows.length} صف</p>
                  </div>
                </div>
                <Button variant="ghost" size="icon" onClick={reset} className="h-8 w-8">
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
                  <p className="text-2xl font-bold text-emerald-500">{validRows.length}</p>
                  <p className="text-xs text-muted-foreground">صالح</p>
                </div>
                <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20">
                  <p className="text-2xl font-bold text-red-500">{errorRows.length}</p>
                  <p className="text-xs text-muted-foreground">أخطاء</p>
                </div>
                <div className="p-3 rounded-lg bg-primary/10 border border-primary/20">
                  <p className="text-2xl font-bold text-primary">{parsedRows.length}</p>
                  <p className="text-xs text-muted-foreground">إجمالي</p>
                </div>
              </div>

              {errorRows.length > 0 && (
                <div className="rounded-lg bg-red-500/5 border border-red-500/20 p-3 space-y-2">
                  <p className="text-xs font-semibold text-red-500 flex items-center gap-2">
                    <AlertTriangle className="h-3.5 w-3.5" /> أخطاء في الأرقام
                  </p>
                  <div className="max-h-32 overflow-y-auto space-y-1">
                    {errorRows.map((r, i) => (
                      <div key={i} className="text-xs text-muted-foreground flex justify-between">
                        <span>{r.customer_name || 'بدون اسم'}</span>
                        <span className="font-mono" dir="ltr">{r.customer_phone}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Preview table */}
              <div className="rounded-lg border border-border/30 overflow-hidden">
                <div className="overflow-x-auto max-h-60">
                  <table className="w-full text-xs">
                    <thead className="bg-muted/30 sticky top-0">
                      <tr>
                        <th className="p-2 text-right font-medium">الاسم</th>
                        <th className="p-2 text-right font-medium">الجوال</th>
                        <th className="p-2 text-right font-medium">المنصة</th>
                        <th className="p-2 text-right font-medium">User</th>
                        <th className="p-2 text-right font-medium">الانتهاء</th>
                        <th className="p-2 text-right font-medium">الحالة</th>
                      </tr>
                    </thead>
                    <tbody>
                      {parsedRows.slice(0, 50).map((r, i) => (
                        <tr key={i} className={`border-t border-border/20 ${r.error ? 'bg-red-500/5' : ''}`}>
                          <td className="p-2">{r.customer_name || '-'}</td>
                          <td className="p-2 font-mono" dir="ltr">{r.customer_phone}</td>
                          <td className="p-2">{r.platform_name || '-'}</td>
                          <td className="p-2 font-mono" dir="ltr">{r.username || '-'}</td>
                          <td className="p-2">{r.expiry_date ? new Date(r.expiry_date).toLocaleDateString('ar-SA') : '-'}</td>
                          <td className="p-2">
                            {r.error ? <Badge variant="destructive" className="text-[10px]">خطأ</Badge> : <Badge className="bg-emerald-600 text-[10px]">صالح</Badge>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <Button className="w-full" onClick={handleImportClick} disabled={validRows.length === 0}>
                <Upload className="h-4 w-4 ml-2" /> بدء الاستيراد ({validRows.length} عميل)
              </Button>
            </CardContent>
          </Card>
        </>
      )}

      {/* Confirmation Dialog */}
      <Dialog open={showConfirm} onOpenChange={setShowConfirm}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>تأكيد الاستيراد</DialogTitle>
            <DialogDescription>
              راجع الملخص التالي قبل المتابعة
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-center">
                <p className="text-xl font-bold text-emerald-500">{validRows.length}</p>
                <p className="text-xs text-muted-foreground">صف صالح</p>
              </div>
              <div className="p-3 rounded-lg bg-blue-500/10 border border-blue-500/20 text-center">
                <p className="text-xl font-bold text-blue-500">{rowsWithCreds.length}</p>
                <p className="text-xs text-muted-foreground">بيانات IPTV</p>
              </div>
            </div>

            <div className="rounded-lg bg-amber-500/10 border border-amber-500/20 p-3 space-y-1.5">
              <p className="text-xs font-semibold text-amber-600 flex items-center gap-2">
                <AlertTriangle className="h-3.5 w-3.5" /> ملاحظات مهمة
              </p>
              <ul className="text-xs text-muted-foreground space-y-1 list-disc list-inside">
                <li>سيتم إنشاء طلبات بحالة "مكتمل يدوياً"</li>
                {rowsWithCreds.length > 0 && (
                  <li>سيتم إنشاء اشتراكات نشطة لـ {rowsWithCreds.length} عميل</li>
                )}
                <li>الطلبات المكررة (نفس الجوال + اسم المستخدم) ستُتخطى تلقائياً</li>
                <li>سيتم جلب بيانات السيرفر (Host، تاريخ الانتهاء) تلقائياً من IPTV</li>
              </ul>
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setShowConfirm(false)}>إلغاء</Button>
            <Button onClick={startImport}>تأكيد الاستيراد</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Importing progress */}
      {stage === 'importing' && (
        <Card className="border-border/30 bg-card/80">
          <CardContent className="py-8 space-y-4">
            <div className="flex items-center gap-3">
              <Loader2 className="h-5 w-5 animate-spin text-primary" />
              <span className="text-sm font-medium">جارٍ استيراد العملاء...</span>
            </div>
            <Progress value={progress} className="h-3" />
            <p className="text-xs text-muted-foreground text-center">{progress}%</p>
          </CardContent>
        </Card>
      )}

      {/* Result */}
      {stage === 'done' && result && (
        <Card className="border-border/30 bg-card/80">
          <CardContent className="py-8 space-y-6">
            <div className="text-center space-y-2">
              <div className="w-16 h-16 mx-auto rounded-full bg-emerald-500/10 flex items-center justify-center">
                <CheckCircle className="h-8 w-8 text-emerald-500" />
              </div>
              <h3 className="text-lg font-bold">تم بنجاح! ✅</h3>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-4 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-center">
                <p className="text-2xl font-bold text-emerald-500">{result.new_customers}</p>
                <p className="text-xs text-muted-foreground">عملاء جدد</p>
              </div>
              <div className="p-4 rounded-lg bg-blue-500/10 border border-blue-500/20 text-center">
                <p className="text-2xl font-bold text-blue-500">{result.existing_customers}</p>
                <p className="text-xs text-muted-foreground">عملاء موجودين</p>
              </div>
              <div className="p-4 rounded-lg bg-primary/10 border border-primary/20 text-center">
                <p className="text-2xl font-bold text-primary">{result.orders_added}</p>
                <p className="text-xs text-muted-foreground">طلبات مضافة</p>
              </div>
              {result.skipped_duplicates > 0 && (
                <div className="p-4 rounded-lg bg-amber-500/10 border border-amber-500/20 text-center">
                  <p className="text-2xl font-bold text-amber-500">{result.skipped_duplicates}</p>
                  <p className="text-xs text-muted-foreground">مكرر (تم تخطيه)</p>
                </div>
              )}
              {result.errors.length > 0 && (
                <div className="p-4 rounded-lg bg-red-500/10 border border-red-500/20 text-center">
                  <p className="text-2xl font-bold text-red-500">{result.errors.length}</p>
                  <p className="text-xs text-muted-foreground">أخطاء</p>
                </div>
              )}
            </div>

            {result.skipped_duplicates > 0 && (
              <div className="rounded-lg bg-amber-500/5 border border-amber-500/20 p-3">
                <p className="text-xs font-semibold text-amber-600 flex items-center gap-2">
                  <SkipForward className="h-3.5 w-3.5" /> تم تخطي {result.skipped_duplicates} طلب مكرر (نفس الجوال + اسم المستخدم)
                </p>
              </div>
            )}

            {result.errors.length > 0 && (
              <div className="rounded-lg bg-red-500/5 border border-red-500/20 p-3 space-y-2">
                <p className="text-xs font-semibold text-red-500">تفاصيل الأخطاء:</p>
                <div className="max-h-40 overflow-y-auto space-y-1">
                  {result.errors.map((err, i) => (
                    <div key={i} className="text-xs text-muted-foreground flex justify-between gap-2">
                      <span>صف {err.row}</span>
                      <span className="font-mono" dir="ltr">{err.phone}</span>
                      <span className="text-red-400">{err.reason}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <Button className="w-full" variant="outline" onClick={reset}>
              استيراد ملف آخر
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
