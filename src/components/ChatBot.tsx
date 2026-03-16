import { useState, useRef, useEffect, useCallback, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Send, Sparkles, User, Loader2, ThumbsUp, ThumbsDown } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { v4 as uuidv4 } from 'uuid';

import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

type Msg = {
  role: 'user' | 'assistant';
  content: string;
  logId?: number | null;
  rating?: 0 | 1 | null;
};

type ChatPanelState = 'closed' | 'opening' | 'open' | 'closing';

type ServerStatus = {
  level: 'excellent' | 'good' | 'weak' | 'offline';
  percent: number;
  responseTime: number;
  lastCheck: Date;
  successCount: number;
};

const CHAT_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/chat-assistant`;
const WA_LINK = 'https://wa.me/966506936877';
const OPEN_CLOSE_DURATION = 320;
const QUICK_QUESTIONS = [
  'ما هي الباقات المتاحة؟',
  'هل يوجد فيلم Oppenheimer؟',
  'ابحث عن مسلسلات كورية',
  'كيف أشترك؟',
];

function containsWhatsAppRef(text: string): boolean {
  const triggers = ['واتساب', 'واتس', 'whatsapp', 'الدعم', 'فريق الدعم', 'تواصل مع'];
  const lower = text.toLowerCase();
  return triggers.some((trigger) => lower.includes(trigger));
}

function getStatusConfig(status: ServerStatus) {
  if (status.level === 'excellent') {
    return {
      label: `متصل بالخادم ${status.percent}%`,
      pulse: true,
      dotClass: 'bg-success',
    };
  }

  if (status.level === 'good') {
    return {
      label: `متصل بالخادم ${status.percent}%`,
      pulse: true,
      dotClass: 'bg-primary',
    };
  }

  if (status.level === 'weak') {
    return {
      label: `اتصال ضعيف ${status.percent}%`,
      pulse: false,
      dotClass: 'bg-gold',
    };
  }

  return {
    label: 'لم يتصل بالخادم',
    pulse: false,
    dotClass: 'bg-destructive',
  };
}

export default function ChatBot() {
  const [panelState, setPanelState] = useState<ChatPanelState>('closed');
  const [messages, setMessages] = useState<Msg[]>([
    { role: 'assistant', content: 'أهلاً بك في سوبريم! 👋\nكيف أقدر أساعدك اليوم؟' },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [viewportHeight, setViewportHeight] = useState('100dvh');
  const [viewportTop, setViewportTop] = useState('0px');
  const [headerHeight, setHeaderHeight] = useState(88);
  const [footerHeight, setFooterHeight] = useState(96);
  const [serverStatus, setServerStatus] = useState<ServerStatus>({
    level: 'excellent',
    percent: 100,
    responseTime: 0,
    lastCheck: new Date(),
    successCount: 0,
  });

  const sessionIdRef = useRef<string>(uuidv4());
  const messagesRef = useRef<Msg[]>(messages);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const footerRef = useRef<HTMLDivElement>(null);
  const successHistory = useRef<boolean[]>([]);
  const closeTimerRef = useRef<number | null>(null);

  const isRendered = panelState !== 'closed';
  const statusConfig = getStatusConfig(serverStatus);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  const openChat = useCallback(() => {
    if (panelState !== 'closed') return;
    setPanelState('opening');
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setPanelState('open');
      });
    });
  }, [panelState]);

  const closeChat = useCallback(() => {
    if (panelState === 'closed' || panelState === 'closing') return;
    setPanelState('closing');

    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
    }

    closeTimerRef.current = window.setTimeout(() => {
      setPanelState('closed');
    }, OPEN_CLOSE_DURATION);
  }, [panelState]);

  const checkServerHealth = useCallback(async () => {
    if (!isRendered) return;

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

      if (!resp.ok) {
        throw new Error('health_failed');
      }

      const data = await resp.json();
      const serverOk = Boolean(data.ok);
      const serverTime = Number(data.responseTime || elapsed);

      successHistory.current.push(serverOk);
      if (successHistory.current.length > 10) successHistory.current.shift();

      const successes = successHistory.current.filter(Boolean).length;
      const total = successHistory.current.length;
      const successRate = total > 0 ? successes / total : Number(serverOk);

      let percent = 0;
      if (serverOk) percent += 40;
      if (serverTime < 2000) percent += 30;
      else if (serverTime < 5000) percent += 15;
      percent += Math.round(successRate * 30);

      let level: ServerStatus['level'] = 'offline';
      if (percent >= 90) level = 'excellent';
      else if (percent >= 60) level = 'good';
      else if (percent >= 20) level = 'weak';

      setServerStatus({
        level,
        percent,
        responseTime: serverTime,
        lastCheck: new Date(),
        successCount: successes,
      });
    } catch {
      successHistory.current.push(false);
      if (successHistory.current.length > 10) successHistory.current.shift();
      setServerStatus((prev) => ({
        ...prev,
        level: 'offline',
        percent: 0,
        lastCheck: new Date(),
      }));
    }
  }, [isRendered]);

  useEffect(() => {
    if (!isRendered) return;

    checkServerHealth();
    const interval = window.setInterval(checkServerHealth, 30000);

    return () => {
      window.clearInterval(interval);
    };
  }, [isRendered, checkServerHealth]);

  useEffect(() => {
    if (!isRendered) return;

    const previousBodyOverflow = document.body.style.overflow;
    const previousHtmlOverflow = document.documentElement.style.overflow;
    const previousOverscroll = document.body.style.overscrollBehavior;

    document.body.style.overflow = 'hidden';
    document.body.style.overscrollBehavior = 'none';
    document.documentElement.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = previousBodyOverflow;
      document.body.style.overscrollBehavior = previousOverscroll;
      document.documentElement.style.overflow = previousHtmlOverflow;
    };
  }, [isRendered]);

  useEffect(() => {
    if (!isRendered) {
      setViewportHeight('100dvh');
      setViewportTop('0px');
      return;
    }

    const vv = window.visualViewport;

    const updateViewport = () => {
      const height = vv ? Math.round(vv.height) : window.innerHeight;
      const top = vv ? Math.round(vv.offsetTop) : 0;

      setViewportHeight(`${height}px`);
      setViewportTop(`${top}px`);
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    };

    updateViewport();

    if (vv) {
      vv.addEventListener('resize', updateViewport);
      vv.addEventListener('scroll', updateViewport);
    } else {
      window.addEventListener('resize', updateViewport);
    }

    return () => {
      if (vv) {
        vv.removeEventListener('resize', updateViewport);
        vv.removeEventListener('scroll', updateViewport);
      } else {
        window.removeEventListener('resize', updateViewport);
      }
    };
  }, [isRendered]);

  useLayoutEffect(() => {
    if (!isRendered) return;

    const updateLayout = () => {
      setHeaderHeight(headerRef.current?.offsetHeight ?? 88);
      setFooterHeight(footerRef.current?.offsetHeight ?? 96);
    };

    updateLayout();

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', updateLayout);
      return () => window.removeEventListener('resize', updateLayout);
    }

    const observer = new ResizeObserver(updateLayout);
    if (headerRef.current) observer.observe(headerRef.current);
    if (footerRef.current) observer.observe(footerRef.current);

    return () => {
      observer.disconnect();
    };
  }, [isRendered, messages.length, loading]);

  useEffect(() => {
    if (!isRendered || panelState !== 'open') return;

    const prefersCoarsePointer = window.matchMedia('(pointer: coarse)').matches;
    if (!prefersCoarsePointer) {
      window.setTimeout(() => inputRef.current?.focus(), 80);
    }
  }, [isRendered, panelState]);

  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;

    requestAnimationFrame(() => {
      container.scrollTop = container.scrollHeight;
    });
  }, [messages, loading, headerHeight, footerHeight, viewportHeight]);

  const handleRate = useCallback(async (msgIndex: number, rating: 0 | 1) => {
    const msg = messagesRef.current[msgIndex];
    if (!msg?.logId || msg.rating === 0 || msg.rating === 1) return;

    setMessages((prev) => prev.map((item, index) => (
      index === msgIndex ? { ...item, rating } : item
    )));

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
      setMessages((prev) => prev.map((item, index) => (
        index === msgIndex ? { ...item, rating: null } : item
      )));
    }
  }, []);

  const fetchLatestLogId = useCallback(async (): Promise<number | null> => {
    try {
      await new Promise((resolve) => window.setTimeout(resolve, 500));
      const { supabase } = await import('@/integrations/supabase/client');
      const { data } = await (supabase as any)
        .from('chat_logs')
        .select('id')
        .eq('session_id', sessionIdRef.current)
        .order('created_at', { ascending: false })
        .limit(1)
        .single();

      return data?.id ?? null;
    } catch {
      return null;
    }
  }, []);

  const sendMessage = useCallback(async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const userMsg: Msg = { role: 'user', content: trimmed };
    const history = [...messagesRef.current, userMsg];
    let assistantSoFar = '';

    setMessages(history);
    setInput('');
    setLoading(true);

    try {
      const resp = await fetch(CHAT_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
        },
        body: JSON.stringify({
          messages: history.map((message) => ({ role: message.role, content: message.content })),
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
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            content: data.reply || 'عذراً، لم أتمكن من الرد.',
            logId: data.logId || null,
            rating: null,
          },
        ]);
        return;
      }

      if (!resp.body) {
        throw new Error('No stream body');
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let streamDone = false;

      const upsertAssistantMessage = (chunk: string) => {
        assistantSoFar += chunk;
        const nextContent = assistantSoFar;

        setMessages((prev) => {
          const last = prev[prev.length - 1];
          if (last?.role === 'assistant') {
            return prev.map((item, index) => (
              index === prev.length - 1 ? { ...item, content: nextContent } : item
            ));
          }

          return [...prev, { role: 'assistant', content: nextContent, logId: null, rating: null }];
        });
      };

      while (!streamDone) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        let indexOfLineBreak = buffer.indexOf('\n');
        while (indexOfLineBreak !== -1) {
          let line = buffer.slice(0, indexOfLineBreak);
          buffer = buffer.slice(indexOfLineBreak + 1);
          if (line.endsWith('\r')) line = line.slice(0, -1);

          if (line.startsWith('data: ')) {
            const json = line.slice(6).trim();
            if (json === '[DONE]') {
              streamDone = true;
              break;
            }

            try {
              const parsed = JSON.parse(json);
              const content = parsed.choices?.[0]?.delta?.content;
              if (content) upsertAssistantMessage(content);
            } catch {
              // ignore partial json frames
            }
          }

          indexOfLineBreak = buffer.indexOf('\n');
        }
      }

      if (!assistantSoFar) {
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', content: 'عذراً، لم أتمكن من الرد.', logId: null, rating: null },
        ]);
      }

      const logId = await fetchLatestLogId();
      if (logId) {
        setMessages((prev) => prev.map((item, index) => (
          index === prev.length - 1 && item.role === 'assistant' ? { ...item, logId } : item
        )));
      }
    } catch (error: any) {
      successHistory.current.push(false);
      if (successHistory.current.length > 10) successHistory.current.shift();
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: `⚠️ ${error.message || 'حدث خطأ'}` },
      ]);
    } finally {
      setLoading(false);
    }
  }, [fetchLatestLogId, loading]);

  const chatPanel = isRendered
    ? createPortal(
        <div
          className="fixed inset-x-0 z-[9999] overflow-hidden bg-background"
          dir="rtl"
          style={{
            top: viewportTop,
            height: viewportHeight,
            maxHeight: viewportHeight,
            transform: panelState === 'open' ? 'translateY(0)' : 'translateY(100%)',
            transition: `transform ${OPEN_CLOSE_DURATION}ms cubic-bezier(0.32, 0.72, 0, 1), height 120ms ease, top 120ms ease`,
            willChange: 'transform, height, top',
          }}
        >
          <div
            className="absolute inset-0 bg-background"
            style={{
              backgroundImage: 'linear-gradient(180deg, hsl(var(--card)), hsl(var(--background)))',
            }}
          />

          <div
            ref={headerRef}
            className="fixed inset-x-0 z-30 border-b border-border bg-card/95 backdrop-blur"
            style={{ top: viewportTop }}
          >
            <div className="px-3 pt-[env(safe-area-inset-top,0px)]">
              <div className="flex items-center gap-2 py-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/15 text-primary">
                  <Sparkles className="h-4 w-4" />
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold leading-tight text-foreground">مساعد سوبريم</p>
                </div>

                <TooltipProvider delayDuration={200}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        className="flex items-center gap-1 rounded-full bg-secondary px-2 py-1 text-[10px] text-secondary-foreground"
                      >
                        <span className={`inline-block h-2 w-2 rounded-full ${statusConfig.dotClass} ${statusConfig.pulse ? 'animate-pulse' : ''}`} />
                        <span className="whitespace-nowrap">{statusConfig.label}</span>
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="bottom" className="max-w-[220px] text-xs" dir="rtl">
                      <div className="space-y-1">
                        <p>حالة الخادم: <strong>{statusConfig.label}</strong></p>
                        <p>زمن الاستجابة: <strong>{serverStatus.responseTime}ms</strong></p>
                        <p>آخر فحص: <strong>{serverStatus.lastCheck.toLocaleTimeString('ar-SA')}</strong></p>
                        <p>الطلبات الناجحة: <strong>{serverStatus.successCount}/{successHistory.current.length}</strong></p>
                      </div>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>

                <button
                  type="button"
                  onClick={closeChat}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary text-secondary-foreground transition-colors hover:bg-muted"
                  aria-label="إغلاق"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          <div
            ref={scrollRef}
            className="absolute inset-x-0 overflow-y-auto overscroll-contain px-4"
            style={{
              top: `${headerHeight}px`,
              bottom: `${footerHeight}px`,
              WebkitOverflowScrolling: 'touch',
            }}
          >
            <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col justify-end py-4">
              <div className="space-y-4">
                {messages.map((message, index) => (
                  <div key={`${message.role}-${index}`}>
                    <div className={`flex gap-2.5 ${message.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
                      <div
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                          message.role === 'user' ? 'bg-primary/15 text-primary' : 'bg-muted text-primary'
                        }`}
                      >
                        {message.role === 'user' ? <User className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
                      </div>

                      <div
                        className={`max-w-[84%] rounded-2xl px-4 py-2.5 ${
                          message.role === 'user'
                            ? 'rounded-tr-sm bg-primary text-primary-foreground'
                            : 'rounded-tl-sm bg-muted text-foreground'
                        }`}
                        style={{ fontSize: '15px', lineHeight: 1.7 }}
                      >
                        {message.role === 'assistant' ? (
                          <div className="prose prose-sm max-w-none text-foreground [&>p]:m-0 [&>ul]:my-1 [&>ol]:my-1">
                            <ReactMarkdown>{message.content}</ReactMarkdown>
                          </div>
                        ) : (
                          message.content
                        )}
                      </div>
                    </div>

                    {message.role === 'assistant' && containsWhatsAppRef(message.content) && (
                      <div className="mr-10 mt-2">
                        <a
                          href={WA_LINK}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 rounded-lg bg-success px-4 py-2 text-sm font-bold text-success-foreground transition-all hover:bg-success/90"
                        >
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z" />
                          </svg>
                          انتقل إلى الواتساب
                        </a>
                      </div>
                    )}

                    {message.role === 'assistant' && index > 0 && !loading && message.logId && (
                      <div className="mr-10 mt-1.5 flex items-center gap-1">
                        {message.rating === null || message.rating === undefined ? (
                          <>
                            <button
                              onClick={() => handleRate(index, 1)}
                              className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-success/20 hover:text-success"
                              title="مفيد"
                            >
                              <ThumbsUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={() => handleRate(index, 0)}
                              className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-destructive/20 hover:text-destructive"
                              title="غير مفيد"
                            >
                              <ThumbsDown className="h-3.5 w-3.5" />
                            </button>
                          </>
                        ) : (
                          <span
                            className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-xs ${
                              message.rating === 1 ? 'bg-success/10 text-success' : 'bg-destructive/10 text-destructive'
                            }`}
                          >
                            {message.rating === 1 ? <ThumbsUp className="h-3 w-3" /> : <ThumbsDown className="h-3 w-3" />}
                            {message.rating === 1 ? 'شكراً!' : 'نأسف لذلك'}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                ))}

                {loading && (
                  <div className="flex gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-muted text-primary">
                      <Sparkles className="h-4 w-4 animate-pulse" />
                    </div>
                    <div className="flex items-center gap-2 rounded-2xl rounded-tl-sm bg-muted px-4 py-2.5">
                      <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                      <span className="text-sm text-muted-foreground">جاري البحث في الخادم...</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div
            ref={footerRef}
            className="absolute inset-x-0 bottom-0 z-20 border-t border-border bg-card/95 backdrop-blur"
            style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
          >
            <div className="mx-auto flex w-full max-w-3xl flex-col px-3 pb-2 pt-2">
              {messages.length <= 1 && (
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {QUICK_QUESTIONS.map((question) => (
                    <button
                      key={question}
                      onClick={() => sendMessage(question)}
                      className="rounded-full border border-border bg-secondary px-3 py-1.5 text-xs text-foreground transition-colors hover:bg-primary hover:text-primary-foreground"
                    >
                      {question}
                    </button>
                  ))}
                </div>
              )}

              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  sendMessage(input);
                }}
                className="flex items-end gap-2"
              >
                <input
                  ref={inputRef}
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  onFocus={() => {
                    requestAnimationFrame(() => {
                      const container = scrollRef.current;
                      if (container) {
                        container.scrollTop = container.scrollHeight;
                      }
                    });
                  }}
                  placeholder="اسأل عن فيلم أو قناة"
                  disabled={loading}
                  className="min-h-11 flex-1 rounded-xl border border-border bg-muted/60 px-3 py-2 text-[16px] text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-primary"
                />
                <Button
                  type="submit"
                  size="icon"
                  disabled={!input.trim() || loading}
                  className="h-11 w-11 shrink-0 rounded-xl"
                >
                  <Send className="h-4 w-4 rotate-180" />
                </Button>
              </form>
            </div>
          </div>
        </div>,
        document.body,
      )
    : null;

  return (
    <>
      {!isRendered && (
        <button
          onClick={openChat}
          className="fixed bottom-5 left-5 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/30 transition-all hover:scale-110 hover:shadow-xl hover:shadow-primary/40 active:scale-95"
          aria-label="فتح المحادثة"
        >
          <div className="relative">
            <Sparkles className="h-6 w-6" />
            <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full bg-success animate-pulse" />
          </div>
        </button>
      )}

      {chatPanel}
    </>
  );
}
