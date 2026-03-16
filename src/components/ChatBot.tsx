import { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import ReactMarkdown from 'react-markdown';
import { v4 as uuidv4 } from 'uuid';

/* ═══════════════════════════════════════════════════════════════
 * SUPREME CHATBOT — Full-screen overlay with slide animation
 * ═══════════════════════════════════════════════════════════════ */

interface Message {
  id: number;
  text: string;
  sender: 'user' | 'bot';
  time: string;
  isSearching?: boolean;
  logId?: number | null;
  rating?: 0 | 1 | null;
}

const CHAT_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/chat-assistant`;
const WA_LINK = 'https://wa.me/966506936877';

const DEFAULT_SUGGESTIONS = [
  'ما هي الباقات المتاحة؟',
  'هل يوجد فيلم Oppenheimer؟',
  'ابحث عن مسلسلات كورية',
  'كيف أشترك؟',
];
const DEFAULT_WELCOME = 'مرحباً! أنا مساعد سوبريم الذكي.\nاسألني عن أي قناة أو فيلم أو مسلسل، أو عن تفاصيل الاشتراكات. 🌟';

function getTime() {
  return new Date().toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit' });
}

function containsWhatsAppRef(text: string): boolean {
  const triggers = ['واتساب', 'واتس', 'whatsapp', 'الدعم', 'فريق الدعم', 'تواصل مع'];
  return triggers.some((t) => text.toLowerCase().includes(t));
}

export default function ChatBot() {
  const [isOpen, setIsOpen] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>(DEFAULT_SUGGESTIONS);
  const [connectionStrength, setConnectionStrength] = useState(100);
  const [connectionLabel, setConnectionLabel] = useState('متصل بالخادم');
  const [settingsLoaded, setSettingsLoaded] = useState(false);

  const sessionIdRef = useRef(uuidv4());
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollLockRef = useRef({ body: '', html: '', overscroll: '' });

  /* ─── Load chatbot settings (welcome + suggestions) from DB ─── */
  useEffect(() => {
    import('@/integrations/supabase/client').then(({ supabase }) => {
      supabase.from('chatbot_settings').select('welcome_message, suggestions').eq('id', 1).single()
        .then(({ data }) => {
          const welcome = data?.welcome_message || DEFAULT_WELCOME;
          const suggs = Array.isArray(data?.suggestions) ? data.suggestions as string[] : DEFAULT_SUGGESTIONS;
          setSuggestions(suggs);
          setMessages([{ id: 1, text: welcome, sender: 'bot', time: getTime() }]);
          setSettingsLoaded(true);
        })
        .catch(() => {
          setMessages([{ id: 1, text: DEFAULT_WELCOME, sender: 'bot', time: getTime() }]);
          setSettingsLoaded(true);
        });
    });
  }, []);

  /* ─── Open / Close ─── */
  const openChat = useCallback(() => {
    if (isOpen) return;
    // Lock scroll
    scrollLockRef.current = {
      body: document.body.style.overflow,
      html: document.documentElement.style.overflow,
      overscroll: document.body.style.overscrollBehavior,
    };
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overscrollBehavior = 'none';

    setIsOpen(true);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => setIsVisible(true));
    });
  }, [isOpen]);

  const closeChat = useCallback(() => {
    setIsVisible(false);
    setTimeout(() => {
      setIsOpen(false);
      // Restore scroll
      document.body.style.overflow = scrollLockRef.current.body;
      document.documentElement.style.overflow = scrollLockRef.current.html;
      document.body.style.overscrollBehavior = scrollLockRef.current.overscroll;
    }, 350);
  }, []);

  /* ─── Auto-scroll to bottom ─── */
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  /* ─── Health check ─── */
  const checkConnection = useCallback(async () => {
    try {
      const resp = await fetch(CHAT_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
        },
        body: JSON.stringify({ healthCheck: true }),
      });
      if (!resp.ok) throw new Error();
      const data = await resp.json();
      const latency = data.responseTime || 999;
      let strength: number;
      if (latency < 200) strength = 100;
      else if (latency < 500) strength = 90;
      else if (latency < 1000) strength = 75;
      else if (latency < 2000) strength = 60;
      else strength = 40;
      setConnectionStrength(strength);
      setConnectionLabel(
        strength >= 90 ? 'متصل بالخادم' : strength >= 70 ? 'اتصال جيد' : strength >= 50 ? 'اتصال ضعيف' : 'اتصال ضعيف جداً',
      );
    } catch {
      setConnectionStrength(0);
      setConnectionLabel('غير متصل');
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    checkConnection();
    const interval = setInterval(checkConnection, 30_000);
    return () => clearInterval(interval);
  }, [isOpen, checkConnection]);

  /* ─── Connection color ─── */
  function getConnectionColor() {
    if (connectionStrength >= 90) return '#4caf50';
    if (connectionStrength >= 60) return '#ff9800';
    if (connectionStrength > 0) return '#f44336';
    return '#555';
  }

  /* ─── Rate message ─── */
  const handleRate = useCallback(async (msgId: number, rating: 0 | 1) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId && m.logId ? { ...m, rating } : m)),
    );
    const msg = messages.find((m) => m.id === msgId);
    if (!msg?.logId) return;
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
      setMessages((prev) =>
        prev.map((m) => (m.id === msgId ? { ...m, rating: null } : m)),
      );
    }
  }, [messages]);

  /* ─── Send message ─── */
  const handleSend = useCallback(async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if (!text || loading) return;

    const userMsg: Message = { id: Date.now(), text, sender: 'user', time: getTime() };
    const searchingId = Date.now() + 1;

    setMessages((prev) => [
      ...prev,
      userMsg,
      { id: searchingId, text: 'جاري البحث في الاشتراك...', sender: 'bot', time: getTime(), isSearching: true },
    ]);
    setInput('');
    setLoading(true);

    // Build conversation history for AI
    const history = [...messages, userMsg]
      .filter((m) => !m.isSearching)
      .map((m) => ({ role: m.sender === 'user' ? 'user' : 'assistant', content: m.text }));

    try {
      const resp = await fetch(CHAT_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
        },
        body: JSON.stringify({
          messages: history,
          sessionId: sessionIdRef.current,
          userId: null,
        }),
      });

      if (!resp.ok) {
        const err = await resp.json().catch(() => ({}));
        throw new Error(err.error || `خطأ ${resp.status}`);
      }

      const contentType = resp.headers.get('content-type') || '';

      if (contentType.includes('application/json')) {
        // Non-streaming response
        const data = await resp.json();
        setMessages((prev) => [
          ...prev.filter((m) => m.id !== searchingId),
          {
            id: Date.now() + 2,
            text: data.reply || 'عذراً، لم أتمكن من الرد.',
            sender: 'bot',
            time: getTime(),
            logId: data.logId || null,
            rating: null,
          },
        ]);
      } else if (resp.body) {
        // Streaming response
        const reader = resp.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let fullText = '';
        let streamDone = false;
        let streamLogId: number | null = null;
        const botMsgId = Date.now() + 2;

        // Remove searching indicator, add empty bot message
        setMessages((prev) => [
          ...prev.filter((m) => m.id !== searchingId),
          { id: botMsgId, text: '', sender: 'bot', time: getTime(), logId: null, rating: null },
        ]);

        while (!streamDone) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          let idx = buffer.indexOf('\n');
          while (idx !== -1) {
            let line = buffer.slice(0, idx);
            buffer = buffer.slice(idx + 1);
            if (line.endsWith('\r')) line = line.slice(0, -1);

            if (line.startsWith('data: ')) {
              const json = line.slice(6).trim();
              if (json === '[DONE]') {
                streamDone = true;
                break;
              }
              try {
                const parsed = JSON.parse(json);
                // Check for logId event from our custom SSE
                if (parsed.logId !== undefined) {
                  streamLogId = parsed.logId;
                } else {
                  const content = parsed.choices?.[0]?.delta?.content;
                  if (content) {
                    fullText += content;
                    const snapshot = fullText;
                    setMessages((prev) =>
                      prev.map((m) => (m.id === botMsgId ? { ...m, text: snapshot } : m)),
                    );
                  }
                }
              } catch {
                // partial json, ignore
              }
            }
            idx = buffer.indexOf('\n');
          }
        }

        if (!fullText) {
          setMessages((prev) =>
            prev.map((m) => (m.id === botMsgId ? { ...m, text: 'عذراً، لم أتمكن من الرد.' } : m)),
          );
        }

        // Attach logId
        if (streamLogId) {
          setMessages((prev) =>
            prev.map((m) => (m.id === botMsgId ? { ...m, logId: streamLogId } : m)),
          );
        }
      }
    } catch (err: any) {
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== searchingId),
        { id: Date.now() + 2, text: `⚠️ ${err.message || 'تعذّر الاتصال بالخادم.'}`, sender: 'bot', time: getTime() },
      ]);
      setConnectionStrength(0);
      setConnectionLabel('غير متصل');
    } finally {
      setLoading(false);
    }
  }, [input, loading, messages]);

  /* ═══════════ Floating Button ═══════════ */
  if (!isOpen) {
    return (
      <button
        onClick={openChat}
        aria-label="فتح المحادثة"
        style={{
          position: 'fixed',
          bottom: '20px',
          left: '20px',
          zIndex: 50,
          width: '56px',
          height: '56px',
          borderRadius: '50%',
          background: 'linear-gradient(135deg, #e91e8c, #c2185b)',
          border: 'none',
          color: '#fff',
          fontSize: '24px',
          cursor: 'pointer',
          boxShadow: '0 4px 20px rgba(233,30,140,0.4)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transition: 'transform 0.2s, box-shadow 0.2s',
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.transform = 'scale(1.1)';
          e.currentTarget.style.boxShadow = '0 6px 25px rgba(233,30,140,0.5)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.transform = 'scale(1)';
          e.currentTarget.style.boxShadow = '0 4px 20px rgba(233,30,140,0.4)';
        }}
      >
        <span style={{ position: 'relative' }}>
          ✦
          <span
            style={{
              position: 'absolute',
              top: '-4px',
              right: '-6px',
              width: '10px',
              height: '10px',
              borderRadius: '50%',
              background: '#4caf50',
              animation: 'pulse 2s infinite',
            }}
          />
        </span>
      </button>
    );
  }

  /* ═══════════ Full-screen Chat Portal ═══════════ */
  return createPortal(
    <div
      dir="rtl"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
      }}
    >
      {/* 100dvh container — shrinks with keyboard automatically */}
      <div
        style={{
          width: '100%',
          maxWidth: '480px',
          height: '100dvh',
          margin: '0 auto',
          display: 'flex',
          flexDirection: 'column',
          background: '#0f0f0f',
          transform: isVisible ? 'translateY(0)' : 'translateY(100%)',
          transition: 'transform 0.35s cubic-bezier(0.4, 0, 0.2, 1)',
          overflow: 'hidden',
        }}
      >
        {/* ─── HEADER ─── */}
        <div
          style={{
            flexShrink: 0,
            padding: '10px 16px',
            paddingTop: 'calc(10px + env(safe-area-inset-top))',
            background: 'linear-gradient(135deg, #e91e8c 0%, #c2185b 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            boxShadow: '0 2px 20px rgba(233,30,140,0.35)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '50%',
                background: 'rgba(255,255,255,0.2)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '18px',
              }}
            >
              ✦
            </div>
            <div>
              <div style={{ color: '#fff', fontWeight: 700, fontSize: '14px' }}>مساعد سوبريم الذكي</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '5px', marginTop: '2px' }}>
                <div
                  style={{
                    width: '7px',
                    height: '7px',
                    borderRadius: '50%',
                    background: getConnectionColor(),
                    boxShadow: connectionStrength > 0 ? `0 0 6px ${getConnectionColor()}` : 'none',
                    animation: connectionStrength > 0 ? 'chatPulse 2s infinite' : 'none',
                  }}
                />
                <span style={{ color: 'rgba(255,255,255,0.9)', fontSize: '11px', fontWeight: 500 }}>
                  {connectionLabel} <span style={{ fontWeight: 700 }}>{connectionStrength}%</span>
                </span>
              </div>
            </div>
          </div>
          <button
            onClick={closeChat}
            style={{
              border: 'none',
              borderRadius: '50%',
              width: '32px',
              height: '32px',
              color: '#fff',
              fontSize: '15px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            ✕
          </button>
        </div>

        {/* Suggestions moved to above input bar */}

        {/* ─── MESSAGES AREA ─── */}
        <div
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '12px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            scrollbarWidth: 'thin',
            scrollbarColor: '#2a2a2a transparent',
            WebkitOverflowScrolling: 'touch',
          }}
        >
          {messages.map((msg) => (
            <div key={msg.id}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: msg.sender === 'user' ? 'flex-start' : 'flex-end',
                  animation: 'chatFadeIn 0.2s ease forwards',
                }}
              >
                <div style={{ maxWidth: '80%', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                  {/* Message bubble */}
                  <div
                    style={{
                      padding: '8px 12px',
                      borderRadius: msg.sender === 'user' ? '14px 14px 14px 4px' : '14px 14px 4px 14px',
                      background:
                        msg.sender === 'user'
                          ? '#272727'
                          : msg.isSearching
                            ? 'rgba(233,30,140,0.1)'
                            : 'linear-gradient(135deg, #e91e8c, #c2185b)',
                      color: msg.isSearching ? '#e91e8c' : '#fff',
                      fontSize: '13px',
                      lineHeight: 1.55,
                      border: msg.isSearching ? '1px solid rgba(233,30,140,0.25)' : 'none',
                      whiteSpace: 'pre-wrap',
                    }}
                  >
                    {msg.isSearching ? (
                      <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span>🔍</span>
                        {msg.text}
                        <span style={{ animation: 'chatBlink 1s infinite' }}>●●●</span>
                      </span>
                    ) : msg.sender === 'bot' ? (
                      <div className="prose prose-sm prose-invert max-w-none [&>p]:m-0 [&>ul]:my-1 [&>ol]:my-1">
                        <ReactMarkdown>{msg.text}</ReactMarkdown>
                      </div>
                    ) : (
                      msg.text
                    )}
                    {!msg.isSearching && (
                      <div style={{ fontSize: '10px', color: 'rgba(255,255,255,0.4)', marginTop: '4px', textAlign: 'left' }}>
                        {msg.time}
                      </div>
                    )}
                  </div>

                  {/* WhatsApp button */}
                  {msg.sender === 'bot' && !msg.isSearching && containsWhatsAppRef(msg.text) && (
                    <a
                      href={WA_LINK}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '8px',
                        padding: '8px 16px',
                        borderRadius: '10px',
                        background: '#25d366',
                        color: '#fff',
                        fontSize: '13px',
                        fontWeight: 700,
                        textDecoration: 'none',
                        alignSelf: 'flex-end',
                        marginTop: '4px',
                      }}
                    >
                      💬 انتقل إلى الواتساب
                    </a>
                  )}

                  {/* Rating buttons */}
                  {msg.sender === 'bot' && !msg.isSearching && msg.logId && !loading && (
                    <div style={{ display: 'flex', gap: '4px', justifyContent: 'flex-end', marginTop: '2px' }}>
                      {msg.rating === null || msg.rating === undefined ? (
                        <>
                          <button
                            onClick={() => handleRate(msg.id, 1)}
                            style={{
                              width: '28px',
                              height: '28px',
                              borderRadius: '50%',
                              border: 'none',
                              background: 'transparent',
                              color: '#666',
                              cursor: 'pointer',
                              fontSize: '14px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                            title="مفيد"
                          >
                            👍
                          </button>
                          <button
                            onClick={() => handleRate(msg.id, 0)}
                            style={{
                              width: '28px',
                              height: '28px',
                              borderRadius: '50%',
                              border: 'none',
                              background: 'transparent',
                              color: '#666',
                              cursor: 'pointer',
                              fontSize: '14px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                            title="غير مفيد"
                          >
                            👎
                          </button>
                        </>
                      ) : (
                        <span
                          style={{
                            fontSize: '11px',
                            color: msg.rating === 1 ? '#4caf50' : '#f44336',
                            padding: '2px 8px',
                            borderRadius: '12px',
                            background: msg.rating === 1 ? 'rgba(76,175,80,0.1)' : 'rgba(244,67,54,0.1)',
                          }}
                        >
                          {msg.rating === 1 ? '👍 شكراً!' : '👎 نأسف لذلك'}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Accuracy note */}
                  {msg.sender === 'bot' && !msg.isSearching && msg.text.length > 20 && (
                    <div style={{ fontSize: '10px', color: '#484848', textAlign: 'right', paddingRight: '4px' }}>
                      ⚠️ قد تحتوي الردود على نسبة خطأ
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>

        {/* ─── SUGGESTIONS (above input, hidden when typing) ─── */}
        {!input.trim() && !loading && messages.length < 4 && (
          <div
            style={{
              flexShrink: 0,
              padding: '6px 12px',
              display: 'flex',
              gap: '6px',
              overflowX: 'auto',
              background: '#141414',
              scrollbarWidth: 'none',
            }}
          >
            {suggestions.map((s) => (
              <button
                key={s}
                onClick={() => handleSend(s)}
                style={{
                  whiteSpace: 'nowrap',
                  padding: '5px 12px',
                  borderRadius: '16px',
                  border: '1px solid rgba(233,30,140,0.5)',
                  background: 'rgba(233,30,140,0.06)',
                  color: '#e91e8c',
                  fontSize: '11px',
                  cursor: 'pointer',
                  flexShrink: 0,
                  transition: 'background 0.15s',
                }}
              >
                {s}
              </button>
            ))}
          </div>
        )}

        {/* ─── INPUT BAR ─── */}
        <div
          style={{
            flexShrink: 0,
            padding: '8px 12px',
            paddingBottom: 'calc(8px + env(safe-area-inset-bottom))',
            background: '#181818',
            borderTop: '1px solid #2a2a2a',
            display: 'flex',
            gap: '8px',
            alignItems: 'center',
          }}
        >
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder="اسأل عن أي فيلم أو قناة..."
            disabled={loading}
            style={{
              flex: 1,
              background: '#272727',
              border: '2px solid transparent',
              borderRadius: '20px',
              padding: '9px 16px',
              color: '#fff',
              fontSize: '14px',
              outline: 'none',
              direction: 'rtl',
              transition: 'border-color 0.2s',
            }}
            onFocus={(e) => {
              (e.target as HTMLInputElement).style.borderColor = '#e91e8c';
            }}
            onBlur={(e) => {
              (e.target as HTMLInputElement).style.borderColor = 'transparent';
            }}
          />
          <button
            onClick={() => handleSend()}
            disabled={!input.trim() || loading}
            style={{
              width: '40px',
              height: '40px',
              borderRadius: '50%',
              background: input.trim() ? 'linear-gradient(135deg, #e91e8c, #c2185b)' : '#2a2a2a',
              border: 'none',
              color: input.trim() ? '#fff' : '#555',
              fontSize: '16px',
              cursor: input.trim() ? 'pointer' : 'default',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              transition: 'all 0.2s',
              boxShadow: input.trim() ? '0 4px 15px rgba(233,30,140,0.4)' : 'none',
            }}
          >
            ➤
          </button>
        </div>
      </div>

      <style>{`
        @keyframes chatPulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.55; transform: scale(0.8); }
        }
        @keyframes chatFadeIn {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes chatBlink {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.2; }
        }
        @keyframes pulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.55; transform: scale(0.8); }
        }
      `}</style>
    </div>,
    document.body,
  );
}
