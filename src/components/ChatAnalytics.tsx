import { useState, useEffect, useCallback, useMemo } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { MessageSquare, ThumbsUp, ThumbsDown, Clock, Search, TrendingUp, AlertTriangle, Loader2, Download } from 'lucide-react';
import * as XLSX from 'xlsx';
import { showBottomToast } from '@/components/ui/BottomToast';
interface ChatLog {
  id: number;
  user_id: string | null;
  session_id: string;
  question: string;
  answer: string;
  rating: number | null;
  response_time_ms: number | null;
  created_at: string;
}

export default function ChatAnalytics() {
  const [logs, setLogs] = useState<ChatLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [dateFilter, setDateFilter] = useState('');
  const [ratingFilter, setRatingFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      let query = (supabase as any)
        .from('chat_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(500);

      if (dateFilter) {
        const startOfDay = `${dateFilter}T00:00:00.000Z`;
        const endOfDay = `${dateFilter}T23:59:59.999Z`;
        query = query.gte('created_at', startOfDay).lte('created_at', endOfDay);
      }

      if (ratingFilter === 'positive') query = query.eq('rating', 1);
      else if (ratingFilter === 'negative') query = query.eq('rating', 0);
      else if (ratingFilter === 'unrated') query = query.is('rating', null);

      const { data, error } = await query;
      if (error) throw error;
      setLogs(data || []);
    } catch (e: any) {
      showBottomToast('فشل تحميل سجلات المحادثات: ' + e.message);
    } finally {
      setLoading(false);
    }
  }, [dateFilter, ratingFilter]);

  useEffect(() => { loadLogs(); }, [loadLogs]);

  const filteredLogs = useMemo(() => {
    if (!searchQuery) return logs;
    const q = searchQuery.toLowerCase();
    return logs.filter(l =>
      l.question.toLowerCase().includes(q) ||
      l.answer.toLowerCase().includes(q) ||
      l.user_id?.includes(q) ||
      l.session_id.includes(q)
    );
  }, [logs, searchQuery]);

  // Stats
  const stats = useMemo(() => {
    const total = logs.length;
    const positive = logs.filter(l => l.rating === 1).length;
    const negative = logs.filter(l => l.rating === 0).length;
    const rated = positive + negative;
    const avgResponseTime = logs.length > 0
      ? Math.round(logs.reduce((sum, l) => sum + (l.response_time_ms || 0), 0) / logs.length)
      : 0;

    // Daily counts
    const dailyCounts: Record<string, number> = {};
    logs.forEach(l => {
      const day = l.created_at.slice(0, 10);
      dailyCounts[day] = (dailyCounts[day] || 0) + 1;
    });

    // Most frequent questions (simplified by first 50 chars)
    const questionCounts: Record<string, number> = {};
    logs.forEach(l => {
      const key = l.question.slice(0, 80);
      questionCounts[key] = (questionCounts[key] || 0) + 1;
    });
    const topQuestions = Object.entries(questionCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10);

    return { total, positive, negative, rated, avgResponseTime, dailyCounts, topQuestions };
  }, [logs]);

  // Daily chart data
  const dailyData = useMemo(() => {
    const entries = Object.entries(stats.dailyCounts).sort((a, b) => a[0].localeCompare(b[0])).slice(-14);
    const max = Math.max(...entries.map(e => e[1]), 1);
    return { entries, max };
  }, [stats.dailyCounts]);

  const exportToExcel = () => {
    if (filteredLogs.length === 0) { showBottomToast('لا توجد بيانات للتصدير'); return; }
    const rows = filteredLogs.map(l => ({
      'ID': l.id,
      'الجلسة': l.session_id,
      'معرف العميل': l.user_id || 'زائر',
      'السؤال': l.question,
      'الإجابة': l.answer,
      'التقييم': l.rating === 1 ? 'إيجابي' : l.rating === 0 ? 'سلبي' : 'لم يُقيّم',
      'زمن الاستجابة (ms)': l.response_time_ms || '',
      'التاريخ': l.created_at,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'ChatLogs');
    XLSX.writeFile(wb, `chat-logs-${new Date().toISOString().slice(0, 10)}.xlsx`);
    showBottomToast('تم تصدير السجلات بنجاح ✅');
  };

  const formatDate = (d: string) => new Date(d).toLocaleDateString('ar-SA', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="border-border/30">
          <CardContent className="p-4 text-center">
            <MessageSquare className="h-5 w-5 mx-auto mb-2 text-primary" />
            <p className="text-2xl font-bold">{stats.total}</p>
            <p className="text-xs text-muted-foreground mt-1">إجمالي الأسئلة</p>
          </CardContent>
        </Card>
        <Card className="border-border/30">
          <CardContent className="p-4 text-center">
            <ThumbsUp className="h-5 w-5 mx-auto mb-2 text-emerald-400" />
            <p className="text-2xl font-bold">{stats.positive}</p>
            <p className="text-xs text-muted-foreground mt-1">تقييم إيجابي</p>
          </CardContent>
        </Card>
        <Card className="border-border/30">
          <CardContent className="p-4 text-center">
            <ThumbsDown className="h-5 w-5 mx-auto mb-2 text-red-400" />
            <p className="text-2xl font-bold">{stats.negative}</p>
            <p className="text-xs text-muted-foreground mt-1">تقييم سلبي</p>
          </CardContent>
        </Card>
        <Card className="border-border/30">
          <CardContent className="p-4 text-center">
            <Clock className="h-5 w-5 mx-auto mb-2 text-yellow-400" />
            <p className="text-2xl font-bold">{stats.avgResponseTime}<span className="text-xs text-muted-foreground mr-1">ms</span></p>
            <p className="text-xs text-muted-foreground mt-1">متوسط زمن الاستجابة</p>
          </CardContent>
        </Card>
      </div>

      {/* Daily Chart */}
      {dailyData.entries.length > 0 && (
        <Card className="border-border/30">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-primary" />
              الأسئلة اليومية (آخر 14 يوم)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {dailyData.entries.map(([day, count]) => (
                <div key={day} className="flex items-center gap-3">
                  <span className="text-xs text-muted-foreground w-20 text-right shrink-0">{day.slice(5)}</span>
                  <div className="flex-1 h-5 bg-muted/30 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary rounded-full transition-all duration-700"
                      style={{ width: `${(count / dailyData.max) * 100}%` }}
                    />
                  </div>
                  <span className="text-xs font-bold w-8 text-left">{count}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Top Questions */}
      {stats.topQuestions.length > 0 && (
        <Card className="border-border/30">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-primary" />
              أكثر الأسئلة تكراراً
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {stats.topQuestions.map(([q, count], i) => (
                <div key={i} className="flex items-center gap-3 text-sm">
                  <Badge variant="secondary" className="shrink-0">{count}×</Badge>
                  <span className="truncate text-muted-foreground">{q}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Negative Ratings */}
      {stats.negative > 0 && (
        <Card className="border-border/30 border-red-500/20">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2 text-red-400">
              <AlertTriangle className="h-4 w-4" />
              أسئلة بتقييم سلبي ({stats.negative})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3 max-h-64 overflow-y-auto">
              {logs.filter(l => l.rating === 0).slice(0, 20).map(l => (
                <div key={l.id} className="border border-border/30 rounded-lg p-3 space-y-1 text-sm">
                  <p className="font-medium text-foreground">❓ {l.question}</p>
                  <p className="text-muted-foreground text-xs line-clamp-2">💬 {l.answer}</p>
                  <p className="text-[10px] text-muted-foreground/60">{formatDate(l.created_at)}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Filters & All Logs */}
      <Card className="border-border/30">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <CardTitle className="text-sm">سجل المحادثات</CardTitle>
            <Button variant="outline" size="sm" onClick={exportToExcel} className="gap-1">
              <Download className="h-3 w-3" /> تصدير Excel
            </Button>
          </div>
          <div className="flex flex-wrap gap-2 mt-2">
            <div className="relative flex-1 min-w-[150px]">
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder="بحث..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="pr-9 h-8 text-xs"
              />
            </div>
            <Input
              type="date"
              value={dateFilter}
              onChange={e => setDateFilter(e.target.value)}
              className="h-8 text-xs w-36"
            />
            <Select value={ratingFilter} onValueChange={setRatingFilter}>
              <SelectTrigger className="h-8 text-xs w-28">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">الكل</SelectItem>
                <SelectItem value="positive">إيجابي 👍</SelectItem>
                <SelectItem value="negative">سلبي 👎</SelectItem>
                <SelectItem value="unrated">لم يُقيّم</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-right w-10">#</TableHead>
                  <TableHead className="text-right">السؤال</TableHead>
                  <TableHead className="text-right">الإجابة</TableHead>
                  <TableHead className="text-right w-16">التقييم</TableHead>
                  <TableHead className="text-right w-16">الزمن</TableHead>
                  <TableHead className="text-right w-28">التاريخ</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredLogs.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                      لا توجد سجلات
                    </TableCell>
                  </TableRow>
                ) : filteredLogs.slice(0, 100).map(l => (
                  <TableRow key={l.id}>
                    <TableCell className="text-xs text-muted-foreground">{l.id}</TableCell>
                    <TableCell className="text-xs max-w-[200px] truncate">{l.question}</TableCell>
                    <TableCell className="text-xs max-w-[250px] truncate text-muted-foreground">{l.answer}</TableCell>
                    <TableCell>
                      {l.rating === 1 ? <ThumbsUp className="h-3.5 w-3.5 text-emerald-400" /> :
                       l.rating === 0 ? <ThumbsDown className="h-3.5 w-3.5 text-red-400" /> :
                       <span className="text-[10px] text-muted-foreground">-</span>}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{l.response_time_ms ? `${l.response_time_ms}ms` : '-'}</TableCell>
                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap">{formatDate(l.created_at)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          {filteredLogs.length > 100 && (
            <p className="text-xs text-muted-foreground text-center mt-3">يُعرض أول 100 سجل من {filteredLogs.length}</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
