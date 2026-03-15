import { useState, useRef, useEffect, useCallback } from 'react';
import { X, Send, Sparkles, User, Loader2, GripHorizontal } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { Button } from '@/components/ui/button';
import { useIsMobile } from '@/hooks/use-mobile';

type Msg = { role: 'user' | 'assistant'; content: string };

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

export default function ChatBot() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([
    { role: 'assistant', content: 'أهلاً بك في سوبريم! 👋\nكيف أقدر أساعدك اليوم؟' },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const isMobile = useIsMobile();

  // --- Keyboard / visualViewport handling for mobile ---
  const [keyboardOffset, setKeyboardOffset] = useState(0);

  useEffect(() => {
    if (!isMobile || !open) return;
    const vv = window.visualViewport;
    if (!vv) return;

    const onResize = () => {
      const fullH = window.innerHeight;
      const visibleH = vv.height;
      const offset = fullH - visibleH;
      setKeyboardOffset(offset > 50 ? offset : 0);
    };

    vv.addEventListener('resize', onResize);
    vv.addEventListener('scroll', onResize);
    return () => {
      vv.removeEventListener('resize', onResize);
      vv.removeEventListener('scroll', onResize);
      setKeyboardOffset(0);
    };
  }, [isMobile, open]);

  // Auto-scroll to bottom
  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      requestAnimationFrame(() => {
        el.scrollTop = el.scrollHeight;
      });
    }
  }, [messages, keyboardOffset]);

  // Focus input on open
  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 350);
    }
  }, [open]);

  // --- Swipe-to-close gesture ---
  const touchStartY = useRef(0);
  const touchDeltaY = useRef(0);
  const [dragY, setDragY] = useState(0);
  const [closing, setClosing] = useState(false);

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    // Only allow swipe from the header grip area
    touchStartY.current = e.touches[0].clientY;
    touchDeltaY.current = 0;
  }, []);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    const delta = e.touches[0].clientY - touchStartY.current;
    if (delta > 0) {
      touchDeltaY.current = delta;
      setDragY(delta);
    }
  }, []);

  const handleTouchEnd = useCallback(() => {
    if (touchDeltaY.current > 100) {
      // Close with animation
      setClosing(true);
      setTimeout(() => {
        setOpen(false);
        setClosing(false);
        setDragY(0);
      }, 300);
    } else {
      setDragY(0);
    }
    touchDeltaY.current = 0;
  }, []);

  // Close handler with animation
  const handleClose = useCallback(() => {
    setClosing(true);
    setTimeout(() => {
      setOpen(false);
      setClosing(false);
      setDragY(0);
    }, 300);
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
        body: JSON.stringify({ messages: history.map(m => ({ role: m.role, content: m.content })) }),
      });

      if (!resp.ok) {
        const err = await resp.json().catch(() => ({}));
        throw new Error(err.error || `خطأ ${resp.status}`);
      }

      const contentType = resp.headers.get('content-type') || '';

      if (contentType.includes('application/json')) {
        const data = await resp.json();
        setMessages(prev => [...prev, { role: 'assistant', content: data.reply || 'عذراً، لم أتمكن من الرد.' }]);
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
          return [...prev, { role: 'assistant', content: current }];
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
        setMessages(prev => [...prev, { role: 'assistant', content: 'عذراً، لم أتمكن من الرد.' }]);
      }
    } catch (e: any) {
      setMessages(prev => [...prev, { role: 'assistant', content: `⚠️ ${e.message || 'حدث خطأ'}` }]);
    } finally {
      setLoading(false);
    }
  }, [messages, loading]);

  // Prevent body scroll when open on mobile
  useEffect(() => {
    if (isMobile && open) {
      document.body.style.overflow = 'hidden';
      return () => { document.body.style.overflow = ''; };
    }
  }, [isMobile, open]);

  return (
    <>
      {/* Floating AI button */}
      <button
        onClick={() => { if (!open) setOpen(true); else handleClose(); }}
        className="fixed bottom-5 left-5 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/30 transition-all hover:scale-110 hover:shadow-xl hover:shadow-primary/40 active:scale-95"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
        aria-label="فتح المحادثة"
      >
        {open ? (
          <X className="h-6 w-6" />
        ) : (
          <div className="relative">
            <Sparkles className="h-6 w-6" />
            <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-success animate-pulse" />
          </div>
        )}
      </button>

      {/* Backdrop for mobile */}
      {open && isMobile && (
        <div
          className={`fixed inset-0 z-[59] bg-black/50 transition-opacity duration-300 ${closing ? 'opacity-0' : 'opacity-100'}`}
          onClick={handleClose}
        />
      )}

      {/* Chat panel */}
      {open && (
        <div
          ref={panelRef}
          className={`fixed z-[60] flex flex-col overflow-hidden bg-card shadow-2xl ${
            isMobile
              ? 'inset-x-0 bottom-0 rounded-t-2xl border-t border-border'
              : 'bottom-24 left-5 w-[370px] max-w-[calc(100vw-2.5rem)] rounded-2xl border border-border'
          }`}
          style={
            isMobile
              ? {
                  height: keyboardOffset > 0
                    ? `calc(85dvh - ${keyboardOffset}px)`
                    : '82dvh',
                  transform: closing
                    ? 'translateY(100%)'
                    : `translateY(${dragY}px)`,
                  transition: dragY > 0 ? 'none' : 'transform 0.3s cubic-bezier(0.32, 0.72, 0, 1), height 0.2s ease',
                  paddingBottom: 'env(safe-area-inset-bottom, 0px)',
                  animation: !closing && dragY === 0 ? 'chatSlideUp 0.35s cubic-bezier(0.32, 0.72, 0, 1)' : undefined,
                }
              : {
                  height: '520px',
                  animation: 'chatSlideUp 0.3s ease-out',
                }
          }
        >
          {/* ═══ HEADER ═══ */}
          <div
            className="flex-shrink-0 touch-none select-none"
            onTouchStart={isMobile ? handleTouchStart : undefined}
            onTouchMove={isMobile ? handleTouchMove : undefined}
            onTouchEnd={isMobile ? handleTouchEnd : undefined}
          >
            {/* Swipe grip indicator (mobile only) */}
            {isMobile && (
              <div className="flex justify-center pt-2 pb-0">
                <div className="h-1 w-10 rounded-full bg-muted-foreground/30" />
              </div>
            )}
            <div
              className="flex items-center gap-3 px-4 py-3"
              style={{ background: 'linear-gradient(135deg, hsl(var(--primary)), hsl(var(--primary) / 0.8))' }}
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-foreground/20 backdrop-blur-sm">
                <Sparkles className="h-5 w-5 text-primary-foreground" />
              </div>
              <div className="flex-1 text-right">
                <p className="text-sm font-bold text-primary-foreground">مساعد سوبريم الذكي</p>
                <p className="text-xs text-primary-foreground/70">مدعوم بالذكاء الاصطناعي ✨</p>
              </div>
              <button
                onClick={handleClose}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-foreground/20 text-primary-foreground transition-colors hover:bg-primary-foreground/30"
                aria-label="إغلاق"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* ═══ MESSAGES AREA ═══ */}
          <div
            ref={scrollRef}
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 space-y-4"
            dir="rtl"
          >
            {messages.map((m, i) => (
              <div key={i}>
                <div className={`flex gap-2.5 ${m.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
                  {/* Avatar */}
                  <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                    m.role === 'user' ? 'bg-primary/20' : 'bg-muted'
                  }`}>
                    {m.role === 'user'
                      ? <User className="h-4 w-4 text-primary" />
                      : <Sparkles className="h-4 w-4 text-primary" />
                    }
                  </div>

                  {/* Bubble */}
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
              </div>
            ))}

            {/* Loading indicator */}
            {loading && (
              <div className="flex gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-muted">
                  <Sparkles className="h-4 w-4 text-primary animate-pulse" />
                </div>
                <div className="rounded-2xl rounded-tl-sm bg-muted px-4 py-2.5 flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">جاري الكتابة...</span>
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

          {/* ═══ INPUT BAR ═══ */}
          <form
            onSubmit={e => { e.preventDefault(); sendMessage(input); }}
            className="flex-shrink-0 flex items-center gap-2 border-t border-border bg-card px-4 py-3"
            dir="rtl"
          >
            <input
              ref={inputRef}
              value={input}
              onChange={e => setInput(e.target.value)}
              placeholder="اسألني عن أي فيلم أو قناة..."
              disabled={loading}
              className="flex-1 bg-muted/50 rounded-xl text-foreground outline-none placeholder:text-muted-foreground px-4 py-2.5 border border-border focus:border-primary transition-colors"
              style={{ fontSize: isMobile ? '16px' : '14px' }}
            />
            <Button
              type="submit"
              size="icon"
              disabled={!input.trim() || loading}
              className="h-10 w-10 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 shrink-0"
            >
              <Send className="h-4 w-4 rotate-180" />
            </Button>
          </form>
        </div>
      )}

      {/* Slide-up animation keyframes */}
      <style>{`
        @keyframes chatSlideUp {
          from { transform: translateY(100%); opacity: 0.5; }
          to { transform: translateY(0); opacity: 1; }
        }
      `}</style>
    </>
  );
}
