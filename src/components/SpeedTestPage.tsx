import React, { useState, useEffect, useRef, useCallback } from 'react';

/* ═══════════════════════════════════════════
   SPEED TEST PAGE — Professional SVG gauge
   with real network measurements
   ═══════════════════════════════════════════ */

interface SpeedTestPageProps {
  onBack: () => void;
}

type Phase = 'idle' | 'ping' | 'download' | 'upload' | 'done';

interface Results {
  ping: number;
  download: number;
  upload: number;
}

/* ── SVG Gauge Component ── */
const SpeedGauge: React.FC<{
  value: number;
  maxValue: number;
  phase: Phase;
  onStart: () => void;
}> = ({ value, maxValue, phase, onStart }) => {
  const size = 280;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 110;
  const strokeWidth = 14;

  // 270° arc from 135° to 405° (bottom-left to bottom-right)
  const startAngle = 135;
  const endAngle = 405;
  const totalAngle = endAngle - startAngle;

  const polarToCartesian = (angle: number) => {
    const rad = (angle * Math.PI) / 180;
    return { x: cx + radius * Math.cos(rad), y: cy + radius * Math.sin(rad) };
  };

  const describeArc = (start: number, end: number) => {
    const s = polarToCartesian(start);
    const e = polarToCartesian(end);
    const largeArc = end - start > 180 ? 1 : 0;
    return `M ${s.x} ${s.y} A ${radius} ${radius} 0 ${largeArc} 1 ${e.x} ${e.y}`;
  };

  const fraction = Math.min(value / maxValue, 1);
  const fillEnd = startAngle + totalAngle * fraction;

  // Scale labels
  const labels = [0, 10, 25, 50, 100, 200];

  // Needle angle
  const needleAngle = startAngle + totalAngle * fraction;
  const needleEnd = polarToCartesian(needleAngle);
  const needleLength = radius - 25;
  const needleEndInner = {
    x: cx + needleLength * Math.cos((needleAngle * Math.PI) / 180),
    y: cy + needleLength * Math.sin((needleAngle * Math.PI) / 180),
  };

  return (
    <div className="relative flex items-center justify-center">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="drop-shadow-2xl">
        {/* Gradient definition */}
        <defs>
          <linearGradient id="gaugeGradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="hsl(var(--gold))" />
            <stop offset="100%" stopColor="hsl(var(--primary))" />
          </linearGradient>
          <filter id="glow">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Background arc */}
        <path
          d={describeArc(startAngle, endAngle)}
          fill="none"
          stroke="hsl(var(--muted))"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          opacity="0.3"
        />

        {/* Filled arc */}
        {phase !== 'idle' && (
          <path
            d={describeArc(startAngle, fillEnd)}
            fill="none"
            stroke="url(#gaugeGradient)"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            filter="url(#glow)"
            className="transition-all duration-200"
          />
        )}

        {/* Scale labels */}
        {labels.map((label) => {
          const angle = startAngle + (label / 200) * totalAngle;
          const pos = polarToCartesian(angle);
          const outerPos = {
            x: cx + (radius + 22) * Math.cos((angle * Math.PI) / 180),
            y: cy + (radius + 22) * Math.sin((angle * Math.PI) / 180),
          };
          // Tick marks
          const tickInner = {
            x: cx + (radius - strokeWidth / 2 - 4) * Math.cos((angle * Math.PI) / 180),
            y: cy + (radius - strokeWidth / 2 - 4) * Math.sin((angle * Math.PI) / 180),
          };
          const tickOuter = {
            x: cx + (radius + strokeWidth / 2 + 2) * Math.cos((angle * Math.PI) / 180),
            y: cy + (radius + strokeWidth / 2 + 2) * Math.sin((angle * Math.PI) / 180),
          };
          return (
            <g key={label}>
              <line x1={tickInner.x} y1={tickInner.y} x2={tickOuter.x} y2={tickOuter.y} stroke="hsl(var(--muted-foreground))" strokeWidth="1.5" opacity="0.4" />
              <text x={outerPos.x} y={outerPos.y} textAnchor="middle" dominantBaseline="central" fill="hsl(var(--muted-foreground))" fontSize="10" fontFamily="Cairo, sans-serif">
                {label}
              </text>
            </g>
          );
        })}

        {/* Needle */}
        {phase !== 'idle' && (
          <line
            x1={cx}
            y1={cy}
            x2={needleEndInner.x}
            y2={needleEndInner.y}
            stroke="hsl(var(--foreground))"
            strokeWidth="2"
            strokeLinecap="round"
            className="transition-all duration-200"
          />
        )}

        {/* Center dot */}
        <circle cx={cx} cy={cy} r="6" fill="hsl(var(--primary))" />
        <circle cx={cx} cy={cy} r="3" fill="hsl(var(--foreground))" />
      </svg>

      {/* Center content */}
      <div className="absolute inset-0 flex items-center justify-center">
        {phase === 'idle' ? (
          <button
            onClick={onStart}
            className="w-24 h-24 rounded-full font-display font-bold text-xl text-primary-foreground flex items-center justify-center animate-[pulse_2s_ease-in-out_infinite]"
            style={{ background: 'linear-gradient(135deg, hsl(var(--gold)), hsl(var(--primary)))' }}
          >
            ابدأ
          </button>
        ) : (
          <div className="text-center mt-2">
            <p className="font-display text-4xl font-black text-foreground leading-none">
              {value.toFixed(1)}
            </p>
            <p className="font-body text-sm text-muted-foreground mt-1">
              {phase === 'ping' ? 'ms' : 'Mbps'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

/* ── Main Speed Test Page ── */
const SpeedTestPage: React.FC<SpeedTestPageProps> = ({ onBack }) => {
  const [phase, setPhase] = useState<Phase>('idle');
  const [currentValue, setCurrentValue] = useState(0);
  const [statusText, setStatusText] = useState('');
  const [results, setResults] = useState<Results | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  /* ── Ping measurement ── */
  const measurePing = useCallback(async (): Promise<number> => {
    const pings: number[] = [];
    for (let i = 0; i < 3; i++) {
      const start = performance.now();
      try {
        await fetch('https://www.cloudflare.com/cdn-cgi/trace', {
          method: 'HEAD',
          cache: 'no-store',
          signal: abortRef.current?.signal,
        });
      } catch { /* ignore */ }
      pings.push(performance.now() - start);
    }
    return Math.round(pings.reduce((a, b) => a + b, 0) / pings.length);
  }, []);

  /* ── Download measurement ── */
  const measureDownload = useCallback(async (onProgress: (mbps: number) => void): Promise<number> => {
    const url = 'https://speed.cloudflare.com/__down?bytes=5000000';
    const start = performance.now();
    let totalBytes = 0;

    try {
      const response = await fetch(url, { cache: 'no-store', signal: abortRef.current?.signal });
      const reader = response.body?.getReader();
      if (!reader) return 0;

      // eslint-disable-next-line no-constant-condition
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        totalBytes += value.length;
        const elapsed = (performance.now() - start) / 1000;
        const mbps = (totalBytes * 8) / (elapsed * 1_000_000);
        onProgress(mbps);
      }
    } catch { /* aborted or error */ }

    const elapsed = (performance.now() - start) / 1000;
    return elapsed > 0 ? (totalBytes * 8) / (elapsed * 1_000_000) : 0;
  }, []);

  /* ── Upload measurement ── */
  const measureUpload = useCallback(async (onProgress: (mbps: number) => void): Promise<number> => {
    const blob = new Blob([new Uint8Array(2_000_000)]);
    const start = performance.now();

    try {
      await fetch('https://speed.cloudflare.com/__up', {
        method: 'POST',
        body: blob,
        signal: abortRef.current?.signal,
      });
    } catch { /* ignore */ }

    const elapsed = (performance.now() - start) / 1000;
    const mbps = elapsed > 0 ? (2_000_000 * 8) / (elapsed * 1_000_000) : 0;
    onProgress(mbps);
    return mbps;
  }, []);

  /* ── Run full test ── */
  const runTest = useCallback(async () => {
    abortRef.current = new AbortController();
    setResults(null);
    setCurrentValue(0);

    // Phase 1: Ping
    setPhase('ping');
    setStatusText('قياس زمن الاستجابة...');
    const ping = await measurePing();
    setCurrentValue(ping);
    await new Promise(r => setTimeout(r, 800));

    // Phase 2: Download
    setPhase('download');
    setStatusText('قياس سرعة التنزيل...');
    setCurrentValue(0);
    const download = await measureDownload((v) => setCurrentValue(v));
    setCurrentValue(download);
    await new Promise(r => setTimeout(r, 500));

    // Phase 3: Upload
    setPhase('upload');
    setStatusText('قياس سرعة الرفع...');
    setCurrentValue(0);
    const upload = await measureUpload((v) => setCurrentValue(v));
    setCurrentValue(upload);
    await new Promise(r => setTimeout(r, 500));

    // Done
    setPhase('done');
    setStatusText('');
    setResults({ ping, download, upload });
  }, [measurePing, measureDownload, measureUpload]);

  const resetTest = () => {
    if (abortRef.current) abortRef.current.abort();
    setPhase('idle');
    setCurrentValue(0);
    setStatusText('');
    setResults(null);
  };

  /* ── Streaming capability analysis ── */
  const getCapabilities = (downloadSpeed: number) => {
    const caps: { icon: string; text: string; ok: boolean }[] = [];
    if (downloadSpeed >= 3) caps.push({ icon: '✅', text: 'بث القنوات المباشرة بجودة SD', ok: true });
    if (downloadSpeed >= 5) caps.push({ icon: '✅', text: 'مشاهدة المسلسلات بجودة HD', ok: true });
    if (downloadSpeed >= 10) caps.push({ icon: '✅', text: 'مشاهدة الأفلام بجودة Full HD', ok: true });
    if (downloadSpeed >= 25) {
      caps.push({ icon: '✅', text: 'بث 4K Ultra HD بدون انقطاع', ok: true });
      caps.push({ icon: '✅', text: 'مشاهدة أكثر من شاشة في نفس الوقت', ok: true });
    }
    if (downloadSpeed < 3) caps.push({ icon: '⚠️', text: 'سرعتك منخفضة — قد تواجه انقطاعاً في البث', ok: false });
    return caps;
  };

  return (
    <div className="min-h-screen bg-background" dir="rtl">
      <div className="max-w-2xl mx-auto px-4 py-8 md:py-12">
        {/* Header with back button */}
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-muted-foreground hover:text-foreground font-body text-sm transition-colors mb-8"
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M6 12L10 8L6 4" />
          </svg>
          الرجوع إلى المتجر
        </button>

        {/* Page title */}
        <div className="text-center mb-10">
          <h1 className="font-display text-3xl md:text-4xl font-black text-foreground mb-3">
            تحليل قوة الإنترنت
          </h1>
          <p className="font-body text-muted-foreground">
            اكتشف مدى قدرة إنترنتك على البث والمشاهدة
          </p>
        </div>

        {/* Gauge */}
        <div className="flex flex-col items-center mb-8">
          <SpeedGauge
            value={phase === 'ping' ? currentValue : currentValue}
            maxValue={phase === 'ping' ? 200 : 200}
            phase={phase}
            onStart={runTest}
          />
          {statusText && (
            <p className="font-body text-sm text-muted-foreground mt-4 animate-fade-in">
              {statusText}
            </p>
          )}
        </div>

        {/* Results */}
        {results && (
          <div className="space-y-8 animate-fade-in">
            {/* Metric cards */}
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: 'Ping', value: `${results.ping}`, unit: 'ms' },
                { label: 'Download', value: results.download.toFixed(1), unit: 'Mbps' },
                { label: 'Upload', value: results.upload.toFixed(1), unit: 'Mbps' },
              ].map((m, i) => (
                <div
                  key={i}
                  className="p-4 rounded-xl bg-card border border-border/50 text-center"
                  style={{
                    borderTopWidth: '2px',
                    borderTopColor: 'transparent',
                    borderImage: 'linear-gradient(90deg, hsl(var(--gold)), hsl(var(--primary))) 1',
                    borderImageSlice: '1 0 0 0',
                  }}
                >
                  <p className="font-body text-xs text-muted-foreground mb-1">{m.label}</p>
                  <p className="font-display text-xl font-bold text-foreground">{m.value}</p>
                  <p className="font-body text-xs text-muted-foreground">{m.unit}</p>
                </div>
              ))}
            </div>

            {/* Streaming capability */}
            <div>
              <h3 className="font-display text-lg font-bold text-foreground text-center mb-4">
                ماذا يمكن لإنترنتك أن يشغّل؟
              </h3>
              <div className="space-y-3">
                {getCapabilities(results.download).map((cap, i) => (
                  <div
                    key={i}
                    className="flex items-center gap-3 p-3 rounded-xl bg-card border border-border/50 animate-fade-in"
                    style={{ animationDelay: `${i * 0.15}s`, animationFillMode: 'both' }}
                  >
                    <span className="text-xl shrink-0">{cap.icon}</span>
                    <span className="font-body text-sm text-foreground flex-1">{cap.text}</span>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-display font-bold ${
                      cap.ok ? 'bg-success/20 text-success' : 'bg-gold/20 text-gold'
                    }`}>
                      {cap.ok ? 'متاح' : 'ضعيف'}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Retry button */}
            <div className="text-center">
              <button
                onClick={resetTest}
                className="px-8 py-3 rounded-xl font-display font-bold text-primary-foreground transition-all hover:brightness-110 shadow-lg"
                style={{ background: 'linear-gradient(135deg, hsl(var(--gold)), hsl(var(--primary)))' }}
              >
                إعادة الاختبار
              </button>
            </div>

            {/* Copyright */}
            <div className="text-center pt-8 pb-4 border-t border-border/50">
              <img src="/logo-icon-transparent.png" alt="فليكس برو" className="h-10 mx-auto mb-3 opacity-50" />
              <p className="font-body text-xs text-muted-foreground">
                © 2025 فليكس برو — جميع الحقوق محفوظة
              </p>
              <p className="font-body text-xs text-muted-foreground/60 mt-1">
                هذه الأداة مخصصة لعملاء فليكس برو حصرياً
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default SpeedTestPage;
