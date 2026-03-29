import { useState, useEffect, useCallback, useRef } from 'react';

let globalShowToast: ((msg: string) => void) | null = null;

export function showBottomToast(message: string) {
  globalShowToast?.(message);
}

export function useBottomToast() {
  return { showToast: showBottomToast };
}

export default function BottomToastProvider() {
  const [message, setMessage] = useState('');
  const [visible, setVisible] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout>>();

  const show = useCallback((msg: string) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setMessage(msg);
    setVisible(true);
    timerRef.current = setTimeout(() => setVisible(false), 2000);
  }, []);

  useEffect(() => {
    globalShowToast = show;
    return () => { globalShowToast = null; };
  }, [show]);

  if (!message) return null;

  return (
    <div
      className="fixed left-1/2 z-[9999] pointer-events-none"
      style={{ bottom: 28, transform: 'translateX(-50%)' }}
    >
      <div
        className="pointer-events-auto whitespace-nowrap"
        style={{
          background: 'rgba(26,26,38,0.95)',
          border: '1px solid rgba(0,208,132,0.25)',
          color: '#00d084',
          padding: '9px 18px',
          borderRadius: 30,
          fontSize: 13,
          fontWeight: 700,
          transition: 'opacity 250ms ease, transform 250ms ease',
          opacity: visible ? 1 : 0,
          transform: visible ? 'translateY(0)' : 'translateY(16px)',
        }}
        onTransitionEnd={() => { if (!visible) setMessage(''); }}
      >
        {message}
      </div>
    </div>
  );
}
