import { useState, useRef, useEffect, useCallback } from 'react';
import { X, Send, Sparkles, User, Loader2, ThumbsUp, ThumbsDown } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { useIsMobile } from '@/hooks/use-mobile';
import { v4 as uuidv4 } from 'uuid';

type Msg = {
  role: 'user' | 'assistant';
  content: string;
  logId?: number | null;
  rating?: 0 | 1 | null;
};

const CHAT_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/chat-assistant`;
const WA_LINK = 'https://wa.me/966506936877';

const QUICK_QUESTIONS = [
  'ما هي الباقات المتاحة؟',
  'هل يوجد فيلم Oppenheimer؟',
  'ابحث عن مسلسلات كورية',
  'كيف أشترك؟',
];

function containsWhatsAppRef(text: string): boolean {
  const triggers = ['واتساب', 'واتس', 'whatsapp', 'الدعم', 'فريق الدعم', 'تواصل مع'];
  const lower = text.toLowerCase();
  return triggers.some(t => lower.includes(t));
}

type ServerStatus = {
  level: 'excellent' | 'good' | 'weak' | 'offline';
  percent: number;
  responseTime: number;
  lastCheck: Date;
  successCount: number;
};

function getStatusConfig(status: ServerStatus) {
  if (status.level === 'excellent') return { color: '#22c55e', label: `متصل بالخادم ${status.percent}%`, pulse: true };
  if (status.level === 'good') return { color: '#f97316', label: `متصل بالخادم ${status.percent}%`, pulse: true };
  if (status.level === 'weak') return { color: '#eab308', label: `اتصال ضعيف ${status.percent}%`, pulse: false };
  return { color: '#ef4444', label: 'لم يتصل بالخادم', pulse: false };
}

export default function ChatBot() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([
    { role: 'assistant', content: 'أهلاً بك في سوبريم! 👋\nكيف أقدر أساعدك اليوم?' },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const isMobile = useIsMobile();
  const sessionIdRef = useRef<string>(uuidv4());

  // Animation states
  const [animState, setAnimState] = useState<'closed' | 'opening' | 'open' | 'closing'>('closed');

  // --- Server status ---
  const [serverStatus, setServerStatus] = useState<ServerStatus>({
    level: 'excellent', percent: 100, responseTime: 0, lastCheck: new Date(), successCount: 0,
  });
  const successHistory = useRef<boolean[]>([]);

  const checkServerHealth = useCallback(async () => {
    try {
      const start = Date.now();
      const resp = await fetch(CHAT_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
        },
        body: JSON.stringify({ healthCheck: true }),
      });
      const elapsed = Date.now() - start;

      if (resp.ok) {
        const data = await resp.json();
        const serverOk = data.ok;
        const serverTime = data.responseTime || elapsed;

        successHistory.current.push(serverOk);
        if (successHistory.current.length > 10) successHistory.current.shift();

        const successes = successHistory.current.filter(Boolean).length;
        const total = successHistory.current.length;
        const successRate = total > 0 ? successes / total : (serverOk ? 1 : 0);

        let percent = 0;
        if (serverOk) percent += 40;
        if (serverTime < 2000) percent += 30;
        else if (serverTime < 5000) percent += 15;
        percent += Math.round(successRate * 30);

        let level: ServerStatus['level'] = 'offline';
        if (percent >= 90) level = 'excellent';
        else if (percent >= 60) level = 'good';
        else if (percent >= 20) level = 'weak';

        setServerStatus({ level, percent, responseTime: serverTime, lastCheck: new Date(), successCount: successes });
      } else {
        successHistory.current.push(false);
        if (successHistory.current.length > 10) successHistory.current.shift();
        setServerStatus(prev => ({ ...prev, level: 'offline', percent: 0, lastCheck: new Date() }));
      }
    } catch {
      successHistory.current.push(false);
      if (successHistory.current.length > 10) successHistory.current.shift();
      setServerStatus(prev => ({ ...prev, level: 'offline', percent: 0, lastCheck: new Date() }));
    }
  }, []);

  useEffect(() => {
    if (animState !== 'open') return;
    checkServerHealth();
    const interval = setInterval(checkServerHealth, 30000);
    return () => clearInterval(interval);
  }, [animState, checkServerHealth]);

  // --- Open / Close logic ---
  const handleOpen = useCallback(() => {
    setAnimState('opening');
    setTimeout(() => setAnimState('open'), 350);
  }, []);

  const handleClose = useCallback(() => {
    setAnimState('closing');
    setTimeout(() => {
      setAnimState('closed');
      setOpen(false);
    }, 300);
  }, []);

  const handleFabClick = useCallback(() => {
    if (!open) {
      setOpen(true);
      handleOpen();
    } else {
      handleClose();
    }
  }, [open, handleOpen, handleClose]);

  // --- Mobile: track visualViewport for keyboard ---
  const [containerHeight, setContainerHeight] = useState<string>('100dvh');
  const [containerTop, setContainerTop] = useState<string>('0px');

  useEffect(() => {
    if (!isMobile || !open) return;
    const vv = window.visualViewport;
    if (!vv) return;

    const update = () => {
      // visualViewport.height = visible area above keyboard
      // visualViewport.offsetTop = how far the viewport scrolled down
      setContainerHeight(`${vv.height}px`);
      setContainerTop(`${vv.offsetTop}px`);
      // Prevent page from scrolling behind chatbot
      window.scrollTo(0, 0);
    };

    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);

    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
      setContainerHeight('100dvh');
      setContainerTop('0px');
    };
  }, [isMobile, open]);

  // Lock body scroll when chatbot is open on mobile
  useEffect(() => {
    if (isMobile && open) {
      const scrollY = window.scrollY;
      document.body.style.overflow = 'hidden';
      document.body.style.position = 'fixed';
      document.body.style.top = `-${scrollY}px`;
      document.body.style.width = '100%';
      return () => {
        document.body.style.overflow = '';
        document.body.style.position = '';
        document.body.style.top = '';
        document.body.style.width = '';
        window.scrollTo(0, scrollY);
      };
    }
  }, [isMobile, open]);

  // Auto-scroll to bottom
  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      requestAnimationFrame(() => { el.scrollTop = el.scrollHeight; });
    }
  }, [messages, containerHeight]);

  // Focus input on open
  useEffect(() => {
    if (animState === 'open') setTimeout(() => inputRef.current?.focus(), 100);
  }, [animState]);

  // --- Rating logic ---
  const handleRate = useCallback(async (msgIndex: number, rating: 0 | 1) => {
    const msg = messages[msgIndex];
    if (!msg?.logId || msg.rating !== undefined && msg.rating !== null) return;

    // Optimistic update
    setMessages(prev => prev.map((m, i) => i === msgIndex ? { ...m, rating } : m));

    try {
      await fetch(CHAT_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
        },
        body: JSON.stringify({ action: 'rate', logId: msg.logId, rating }),
      });
    } catch {
      // Revert on error
      setMessages(prev => prev.map((m, i) => i === msgIndex ? { ...m, rating: null } : m));
    }
  }, [messages]);

  // --- Fetch logId for streamed responses ---
  const fetchLatestLogId = useCallback(async (): Promise<number | null> => {
    try {
      // Small delay to let the server finish logging
      await new Promise(r => setTimeout(r, 500));
      const { supabase } = await import('@/integrations/supabase/client');
      const { data } = await (supabase as any)
        .from('chat_logs')
        .select('id')
        .eq('session_id', sessionIdRef.current)
        .order('created_at', { ascending: false })
        .limit(1)
        .single();
      return data?.id || null;
    } catch {
      return null;
    }
  }, []);

  // --- Send message logic ---
  const sendMessage = useCallback(async (text: string) => {
    if (!text.trim() || loading) return;
    const userMsg: Msg = { role: 'user', content: text.trim() };
    const history = [...messages, userMsg];
    setMessages(history);
    setInput('');
    setLoading(true);

    let assistantSoFar = '';

    try {
      const resp = await fetch(CHAT_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
        },
        body: JSON.stringify({
          messages: history.map(m => ({ role: m.role, content: m.content })),
          sessionId: sessionIdRef.current,
          userId: null,
        }),
      });

      if (!resp.ok) {
        const err = await resp.json().catch(() => ({}));
        throw new Error(err.error || `خطأ ${resp.status}`);
      }

      successHistory.current.push(true);
      if (successHistory.current.length > 10) successHistory.current.shift();

      const contentType = resp.headers.get('content-type') || '';

      if (contentType.includes('application/json')) {
        const data = await resp.json();
        setMessages(prev => [...prev, {
          role: 'assistant',
          content: data.reply || 'عذراً، لم أتمكن من الرد.',
          logId: data.logId || null,
          rating: null,
        }]);
        setLoading(false);
        return;
      }

      if (!resp.body) throw new Error('No stream body');
      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let streamDone = false;

      const upsert = (chunk: string) => {
        assistantSoFar += chunk;
        const current = assistantSoFar;
        setMessages(prev => {
          const last = prev[prev.length - 1];
          if (last?.role === 'assistant' && prev.length > history.length) {
            return prev.map((m, i) => i === prev.length - 1 ? { ...m, content: current } : m);
          }
          return [...prev, { role: 'assistant', content: current, logId: null, rating: null }];
        });
      };

      while (!streamDone) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        let idx: number;
        while ((idx = buffer.indexOf('\n')) !== -1) {
          let line = buffer.slice(0, idx);
          buffer = buffer.slice(idx + 1);
          if (line.endsWith('\r')) line = line.slice(0, -1);
          if (!line.startsWith('data: ')) continue;
          const json = line.slice(6).trim();
          if (json === '[DONE]') { streamDone = true; break; }
          try {
            const parsed = JSON.parse(json);
            const c = parsed.choices?.[0]?.delta?.content;
            if (c) upsert(c);
          } catch { /* partial */ }
        }
      }

      if (!assistantSoFar) {
        setMessages(prev => [...prev, { role: 'assistant', content: 'عذراً، لم أتمكن من الرد.', logId: null, rating: null }]);
      }

      // Fetch logId for streamed response
      const logId = await fetchLatestLogId();
      if (logId) {
        setMessages(prev => prev.map((m, i) =>
          i === prev.length - 1 && m.role === 'assistant' ? { ...m, logId } : m
        ));
      }
    } catch (e: any) {
      successHistory.current.push(false);
      if (successHistory.current.length > 10) successHistory.current.shift();
      setMessages(prev => [...prev, { role: 'assistant', content: `⚠️ ${e.message || 'حدث خطأ'}` }]);
    } finally {
      setLoading(false);
    }
  }, [messages, loading, fetchLatestLogId]);

  const statusConfig = getStatusConfig(serverStatus);

  // Determine if panel should render
  const showPanel = open || animState === 'closing';

  return (
    <>
      {/* ══════ Floating AI button ══════ */}
      {!open && (
        <button
          onClick={handleFabClick}
          className="fixed bottom-5 left-5 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/30 transition-all hover:scale-110 hover:shadow-xl hover:shadow-primary/40 active:scale-95"
          aria-label="فتح المحادثة"
        >
          <div className="relative">
            <Sparkles className="h-6 w-6" />
            <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-success animate-pulse" />
          </div>
        </button>
      )}

      {/* ══════ Chat Panel ══════ */}
      {showPanel && (
        <div
          className="fixed z-[9999] flex flex-col overflow-hidden bg-card"
          style={
            isMobile
              ? {
                  position: 'fixed' as const,
                  top: containerTop,
                  left: 0,
                  right: 0,
                  height: containerHeight,
                  maxHeight: containerHeight,
                  transform:
                    animState === 'closing' ? 'translateY(100%)'
                    : animState === 'opening' ? undefined
                    : 'translateY(0)',
                  transition: 'transform 0.3s cubic-bezier(0.32, 0.72, 0, 1), height 0.05s linear, top 0.05s linear',
                  animation: animState === 'opening' ? 'chatSlideUp 0.35s cubic-bezier(0.32, 0.72, 0, 1) forwards' : undefined,
                }
              : {
                  bottom: '5.5rem',
                  left: '1.25rem',
                  width: '370px',
                  maxWidth: 'calc(100vw - 2.5rem)',
                  height: '520px',
                  borderRadius: '1rem',
                  border: '1px solid hsl(var(--border))',
                  boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)',
                  animation: animState === 'opening' ? 'chatScaleIn 0.3s ease-out forwards' : undefined,
                  transform: animState === 'closing' ? 'scale(0.95) translateY(10px)' : undefined,
                  opacity: animState === 'closing' ? 0 : 1,
                  transition: 'transform 0.25s ease, opacity 0.25s ease',
                }
          }
        >
          {/* ═══ HEADER — fixed at top ═══ */}
          <div
            className="flex-shrink-0"
            style={{
              paddingTop: isMobile ? 'env(safe-area-inset-top, 0px)' : undefined,
              background: 'linear-gradient(135deg, hsl(var(--primary)), hsl(var(--primary) / 0.8))',
            }}
          >
            <div className="flex items-center gap-2 px-3 py-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-foreground/20 backdrop-blur-sm">
                <Sparkles className="h-4 w-4 text-primary-foreground" />
              </div>
              <div className="flex-1 text-right">
                <p className="text-sm font-bold text-primary-foreground leading-tight">مساعد سوبريم</p>
              </div>

              {/* Server status */}
              <TooltipProvider delayDuration={200}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      className="flex items-center gap-1 rounded-full bg-primary-foreground/10 px-2 py-1 text-[10px] text-primary-foreground/90 transition-colors hover:bg-primary-foreground/20"
                    >
                      <span
                        className={`inline-block h-2 w-2 rounded-full ${statusConfig.pulse ? 'animate-pulse' : ''}`}
                        style={{ backgroundColor: statusConfig.color }}
                      />
                      <span className="whitespace-nowrap">{statusConfig.label}</span>
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom" className="text-xs max-w-[200px]" dir="rtl">
                    <div className="space-y-1">
                      <p>حالة الخادم: <strong>{statusConfig.label}</strong></p>
                      <p>زمن الاستجابة: <strong>{serverStatus.responseTime}ms</strong></p>
                      <p>آخر فحص: <strong>{serverStatus.lastCheck.toLocaleTimeString('ar-SA')}</strong></p>
                      <p>الطلبات الناجحة: <strong>{serverStatus.successCount}/{successHistory.current.length}</strong></p>
                    </div>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>

              {/* Close button */}
              <button
                type="button"
                onClick={handleClose}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-foreground/20 text-primary-foreground transition-colors hover:bg-primary-foreground/30"
                aria-label="إغلاق"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* ═══ MESSAGES AREA — fills remaining space ═══ */}
          <div
            ref={scrollRef}
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 space-y-4"
            dir="rtl"
          >
            {messages.map((m, i) => (
              <div key={i}>
                <div className={`flex gap-2.5 ${m.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
                  <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                    m.role === 'user' ? 'bg-primary/20' : 'bg-muted'
                  }`}>
                    {m.role === 'user'
                      ? <User className="h-4 w-4 text-primary" />
                      : <Sparkles className="h-4 w-4 text-primary" />
                    }
                  </div>
                  <div
                    className={`max-w-[78%] rounded-2xl px-4 py-2.5 ${
                      m.role === 'user'
                        ? 'bg-primary text-primary-foreground rounded-tr-sm'
                        : 'bg-muted text-foreground rounded-tl-sm'
                    }`}
                    style={{ fontSize: isMobile ? '15px' : '14px', lineHeight: '1.6' }}
                  >
                    {m.role === 'assistant' ? (
                      <div className="prose prose-sm max-w-none [&>p]:m-0 [&>ul]:my-1 [&>ol]:my-1 text-foreground">
                        <ReactMarkdown>{m.content}</ReactMarkdown>
                      </div>
                    ) : m.content}
                  </div>
                </div>

                {/* WhatsApp button */}
                {m.role === 'assistant' && containsWhatsAppRef(m.content) && (
                  <div className="mt-2 mr-10">
                    <a
                      href={WA_LINK}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-lg bg-success px-4 py-2 text-sm font-bold text-success-foreground transition-all hover:bg-success/90 hover:shadow-md"
                    >
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z" />
                      </svg>
                      انتقل إلى الواتساب
                    </a>
                  </div>
                )}

                {/* ═══ RATING BUTTONS ═══ */}
                {m.role === 'assistant' && i > 0 && !loading && m.logId && (
                  <div className="mt-1.5 mr-10 flex items-center gap-1">
                    {m.rating === null || m.rating === undefined ? (
                      <>
                        <button
                          onClick={() => handleRate(i, 1)}
                          className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-success/20 hover:text-success"
                          title="مفيد"
                        >
                          <ThumbsUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => handleRate(i, 0)}
                          className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-destructive/20 hover:text-destructive"
                          title="غير مفيد"
                        >
                          <ThumbsDown className="h-3.5 w-3.5" />
                        </button>
                      </>
                    ) : (
                      <span className={`flex items-center gap-1 text-xs px-2 py-0.5 rounded-full ${
                        m.rating === 1 ? 'bg-success/10 text-success' : 'bg-destructive/10 text-destructive'
                      }`}>
                        {m.rating === 1 ? <ThumbsUp className="h-3 w-3" /> : <ThumbsDown className="h-3 w-3" />}
                        {m.rating === 1 ? 'شكراً!' : 'نأسف لذلك'}
                      </span>
                    )}
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="flex gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-muted">
                  <Sparkles className="h-4 w-4 text-primary animate-pulse" />
                </div>
                <div className="rounded-2xl rounded-tl-sm bg-muted px-4 py-2.5 flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">جاري البحث في الخادم...</span>
                </div>
              </div>
            )}
          </div>

          {/* Quick questions */}
          {messages.length <= 1 && (
            <div className="flex-shrink-0 flex flex-wrap gap-1.5 px-4 pb-2" dir="rtl">
              {QUICK_QUESTIONS.map((q) => (
                <button
                  key={q}
                  onClick={() => sendMessage(q)}
                  className="rounded-full border border-border bg-secondary px-3 py-1.5 text-xs text-foreground transition-colors hover:bg-primary hover:text-primary-foreground"
                >
                  {q}
                </button>
              ))}
            </div>
          )}

          {/* ═══ INPUT BAR — pinned at bottom ═══ */}
          <form
            onSubmit={e => { e.preventDefault(); sendMessage(input); }}
            className="flex-shrink-0 flex items-center gap-2 border-t border-border bg-card px-3 py-2"
            dir="rtl"
            style={{ paddingBottom: isMobile ? 'calc(env(safe-area-inset-bottom, 0px) + 8px)' : undefined }}
          >
            <input
              ref={inputRef}
              value={input}
              onChange={e => setInput(e.target.value)}
              onFocus={() => {
                requestAnimationFrame(() => {
                  const el = scrollRef.current;
                  if (el) el.scrollTop = el.scrollHeight;
                });
              }}
              placeholder="اسأل عن فيلم أو قناة"
              disabled={loading}
              className="flex-1 rounded-xl border border-border bg-muted/50 px-3 py-2 text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-primary"
              style={{ fontSize: isMobile ? '16px' : '14px' }}
            />
            <Button
              type="submit"
              size="icon"
              disabled={!input.trim() || loading}
              className="h-9 w-9 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 shrink-0"
            >
              <Send className="h-4 w-4 rotate-180" />
            </Button>
          </form>
        </div>
      )}

      <style>{`
        @keyframes chatSlideUp {
          from { transform: translateY(100%); }
          to { transform: translateY(0); }
        }
        @keyframes chatScaleIn {
          from { transform: scale(0.9) translateY(20px); opacity: 0; }
          to { transform: scale(1) translateY(0); opacity: 1; }
        }
      `}</style>
    </>
  );
}
