import React, { useState, useRef, useCallback, useEffect } from 'react';

/* ═══════════════════════════════════════════════════════════════
   SPEED TEST PAGE — Premium SVG gauge with accurate measurements
   Complete rewrite: smooth rAF animations, parallel downloads,
   outlier-removed ping, streaming capability analysis.
   ═══════════════════════════════════════════════════════════════ */

interface SpeedTestPageProps {
  onBack: () => void;
}

type Phase = 'idle' | 'ping' | 'download' | 'upload' | 'done';

interface Results {
  ping: number;
  download: number;
  upload: number;
}

/* ── Easing helper ── */
function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

/* ── Smooth number animator using rAF ── */
function animateValue(
  from: number,
  to: number,
  duration: number,
  onUpdate: (v: number) => void,
  onDone?: () => void
) {
  const start = performance.now();
  function tick(now: number) {
    const elapsed = now - start;
    const progress = Math.min(elapsed / duration, 1);
    const eased = easeOutCubic(progress);
    onUpdate(from + (to - from) * eased);
    if (progress < 1) {
      requestAnimationFrame(tick);
    } else {
      onDone?.();
    }
  }
  requestAnimationFrame(tick);
}

/* ══════════════════════════════════════
   PREMIUM SVG GAUGE COMPONENT
   240° arc, needle with overshoot,
   concentric rings, glow effects
   ══════════════════════════════════════ */
const SpeedGauge: React.FC<{
  displayValue: number;   // smoothly animated display value
  phase: Phase;
  onStart: () => void;
  isRunning: boolean;
}> = ({ displayValue, phase, onStart, isRunning }) => {
  /* Responsive size: 300 mobile, 380 desktop (handled by viewBox + CSS) */
  const size = 380;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 150;
  const strokeWidth = 16;
  const maxValue = 200;

  /* 240° arc: starts at 150° (bottom-left), ends at 390° (bottom-right) */
  const startAngleDeg = 150;
  const sweepDeg = 240;
  const endAngleDeg = startAngleDeg + sweepDeg;

  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const polar = (angle: number, r: number) => ({
    x: cx + r * Math.cos(toRad(angle)),
    y: cy + r * Math.sin(toRad(angle)),
  });

  /* SVG arc path using stroke-dasharray/offset for smooth fill */
  const arcCircumference = 2 * Math.PI * radius;
  const arcLength = (sweepDeg / 360) * arcCircumference;
  const fraction = Math.min(displayValue / maxValue, 1);
  const filledLength = arcLength * fraction;
  const dashOffset = arcLength - filledLength;

  /* Needle rotation: 0 Mbps → -120°, 200 Mbps → +120° (relative to 12 o'clock) */
  /* In our coordinate system: startAngle=150° maps to needle rotation,
     endAngle=390° maps to max. We rotate the needle group. */
  const needleRotation = startAngleDeg + sweepDeg * fraction + 90;
  /* +90 because SVG 0° is 3-o'clock, needle points "up" by default */

  /* Arc start point for the stroke path */
  const arcStart = polar(startAngleDeg, radius);

  /* Describe the arc as a path for stroke-dasharray technique */
  const describeArcPath = () => {
    const s = polar(startAngleDeg, radius);
    const e = polar(endAngleDeg, radius);
    const largeArc = sweepDeg > 180 ? 1 : 0;
    return `M ${s.x} ${s.y} A ${radius} ${radius} 0 ${largeArc} 1 ${e.x} ${e.y}`;
  };

  const arcPath = describeArcPath();

  /* Scale labels with positions */
  const scaleLabels = [0, 10, 25, 50, 100, 200];

  return (
    <div className="relative flex items-center justify-center">
      <svg
        /* Responsive: 300px on mobile via CSS, viewBox keeps coords consistent */
        className="w-[300px] h-[300px] md:w-[380px] md:h-[380px]"
        viewBox={`0 0 ${size} ${size}`}
      >
        <defs>
          {/* Brand gradient for arc fill */}
          <linearGradient id="arcGradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#f97316" />
            <stop offset="100%" stopColor="#ec4899" />
          </linearGradient>
          {/* Needle tip glow */}
          <radialGradient id="needleTipGlow">
            <stop offset="0%" stopColor="#f97316" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#ec4899" stopOpacity="0" />
          </radialGradient>
          {/* Glow filter for active arc */}
          <filter id="arcGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="6" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Ring 1: Outer decorative ring */}
        <circle
          cx={cx} cy={cy} r={radius + 20}
          fill="none" stroke="rgba(255,255,255,0.05)"
          strokeWidth="1"
        />

        {/* Ring 3: Inner glow ring — pulses during test */}
        <circle
          cx={cx} cy={cy} r={radius - 20}
          fill="none"
          stroke="url(#arcGradient)"
          strokeWidth="1"
          opacity={isRunning ? 0.3 : 0.08}
          className={isRunning ? 'animate-[gaugeGlowPulse_1.5s_ease-in-out_infinite]' : ''}
        />

        {/* Ring 2: Background arc track */}
        <path
          d={arcPath}
          fill="none"
          stroke="#1e1e2e"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
        />

        {/* Ring 2: Active arc fill — uses dasharray for smooth animation */}
        {phase !== 'idle' && (
          <path
            d={arcPath}
            fill="none"
            stroke="url(#arcGradient)"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={`${arcLength}`}
            strokeDashoffset={dashOffset}
            filter={isRunning ? 'url(#arcGlow)' : undefined}
            style={{ transition: 'stroke-dashoffset 300ms cubic-bezier(0.25, 1, 0.5, 1)' }}
          />
        )}

        {/* Scale tick marks & labels */}
        {scaleLabels.map((label) => {
          const angleDeg = startAngleDeg + (label / maxValue) * sweepDeg;
          const innerTick = polar(angleDeg, radius - strokeWidth / 2 - 4);
          const outerTick = polar(angleDeg, radius + strokeWidth / 2 + 3);
          const labelPos = polar(angleDeg, radius + 28);
          /* Highlight label nearest to current speed */
          const isActive = phase !== 'idle' && phase !== 'done'
            && Math.abs(displayValue - label) < (label === 0 ? 5 : label * 0.3);
          return (
            <g key={label}>
              <line
                x1={innerTick.x} y1={innerTick.y}
                x2={outerTick.x} y2={outerTick.y}
                stroke={isActive ? '#f97316' : 'rgba(255,255,255,0.2)'}
                strokeWidth="1.5"
              />
              <text
                x={labelPos.x} y={labelPos.y}
                textAnchor="middle" dominantBaseline="central"
                fill={isActive ? '#f97316' : 'rgba(255,255,255,0.4)'}
                fontSize={isActive ? '12' : '10'}
                fontFamily="Cairo, sans-serif"
                fontWeight={isActive ? '700' : '400'}
                style={{ transition: 'fill 300ms, font-size 300ms' }}
              >
                {label}
              </text>
            </g>
          );
        })}

        {/* Needle — uses CSS transform for smooth overshoot animation */}
        {phase !== 'idle' && (
          <g
            style={{
              transform: `rotate(${needleRotation}deg)`,
              transformOrigin: `${cx}px ${cy}px`,
              transition: 'transform 300ms cubic-bezier(0.34, 1.56, 0.64, 1)',
            }}
          >
            {/* Needle line */}
            <line
              x1={cx} y1={cy}
              x2={cx} y2={cy - radius + 25}
              stroke="url(#arcGradient)"
              strokeWidth="2"
              strokeLinecap="round"
            />
            {/* Needle tip glow circle */}
            <circle
              cx={cx} cy={cy - radius + 25}
              r="4"
              fill="#f97316"
            />
            <circle
              cx={cx} cy={cy - radius + 25}
              r="8"
              fill="url(#needleTipGlow)"
              opacity="0.6"
            />
          </g>
        )}

        {/* Center hub */}
        <circle cx={cx} cy={cy} r="8" fill="#1e1e2e" stroke="url(#arcGradient)" strokeWidth="2" />
        <circle cx={cx} cy={cy} r="3" fill="hsl(var(--foreground))" />
      </svg>

      {/* Center content overlay */}
      <div className="absolute inset-0 flex items-center justify-center">
        {phase === 'idle' ? (
          /* Start button with breathing animation */
          <button
            onClick={onStart}
            className="w-20 h-20 rounded-full font-display font-bold text-lg text-white
                       flex items-center justify-center shadow-lg
                       animate-[breathe_2s_ease-in-out_infinite]"
            style={{
              background: 'linear-gradient(135deg, #f97316, #ec4899)',
            }}
          >
            ابدأ
          </button>
        ) : (
          <div className="text-center">
            <p
              className="font-display font-black text-foreground leading-none"
              style={{ fontSize: 'clamp(2.5rem, 8vw, 4rem)' }}
            >
              {displayValue.toFixed(1)}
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

/* ══════════════════════════════════════
   MEASUREMENT ENGINE
   Parallel downloads, outlier-removed ping
   ══════════════════════════════════════ */

async function measurePingAccurate(signal?: AbortSignal): Promise<number> {
  const samples: number[] = [];
  for (let i = 0; i < 5; i++) {
    const t = performance.now();
    try {
      await fetch('https://speed.cloudflare.com/__down?bytes=0', {
        cache: 'no-store',
        method: 'HEAD',
        signal,
      });
    } catch { /* ignore aborted */ }
    samples.push(performance.now() - t);
    await new Promise(r => setTimeout(r, 200));
  }
  /* Remove highest outlier */
  samples.sort((a, b) => a - b);
  samples.pop();
  return Math.round(samples.reduce((a, b) => a + b, 0) / samples.length);
}

async function measureDownloadParallel(
  onProgress: (mbps: number) => void,
  signal?: AbortSignal
): Promise<number> {
  const startTime = performance.now();
  let totalBytesReceived = 0;

  /* 4 parallel streams × ~6.25MB each = ~25MB total */
  const streams = Array(4).fill(null).map(() =>
    fetch('https://speed.cloudflare.com/__down?bytes=6250000', {
      cache: 'no-store',
      signal,
    }).then(async (res) => {
      const reader = res.body!.getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        totalBytesReceived += value.byteLength;
        const elapsed = (performance.now() - startTime) / 1000;
        if (elapsed > 0.1) {
          const currentMbps = (totalBytesReceived * 8) / elapsed / 1_000_000;
          onProgress(currentMbps);
        }
      }
    }).catch(() => { /* aborted */ })
  );

  await Promise.all(streams);
  const totalElapsed = (performance.now() - startTime) / 1000;
  return totalElapsed > 0 ? (totalBytesReceived * 8) / totalElapsed / 1_000_000 : 0;
}

async function measureUploadAccurate(
  onProgress: (mbps: number) => void,
  signal?: AbortSignal
): Promise<number> {
  const blob = new Blob([new ArrayBuffer(2_000_000)]);
  const startTime = performance.now();

  try {
    await fetch('https://speed.cloudflare.com/__up', {
      method: 'POST',
      body: blob,
      cache: 'no-store',
      signal,
    });
  } catch { /* ignore */ }

  const elapsed = (performance.now() - startTime) / 1000;
  const speedMbps = elapsed > 0 ? (blob.size * 8) / elapsed / 1_000_000 : 0;
  onProgress(speedMbps);
  return speedMbps;
}

/* ══════════════════════════════════════
   STREAMING CAPABILITY ANALYSIS
   Detailed thresholds per speed tier
   ══════════════════════════════════════ */
function getCapabilities(speed: number): { icon: string; text: string; ok: boolean }[] {
  if (speed < 3) return [
    { icon: '⚠️', text: 'سرعتك منخفضة جداً — البث غير مستقر', ok: false },
    { icon: '⚠️', text: 'قد تواجه انقطاعاً مستمراً في جميع الخدمات', ok: false },
  ];
  if (speed < 5) return [
    { icon: '✅', text: 'بث القنوات المباشرة بجودة SD', ok: true },
    { icon: '⚠️', text: 'الأفلام والمسلسلات قد تتوقف للتحميل', ok: false },
  ];
  if (speed < 10) return [
    { icon: '✅', text: 'بث القنوات المباشرة بجودة HD', ok: true },
    { icon: '✅', text: 'مشاهدة المسلسلات بجودة HD', ok: true },
    { icon: '⚠️', text: 'الأفلام بجودة Full HD قد تكون غير مستقرة', ok: false },
  ];
  if (speed < 25) return [
    { icon: '✅', text: 'بث القنوات المباشرة بجودة Full HD', ok: true },
    { icon: '✅', text: 'مشاهدة الأفلام بجودة Full HD', ok: true },
    { icon: '✅', text: 'المسلسلات بجودة 4K', ok: true },
    { icon: '⚠️', text: 'بث 4K للأفلام قد يكون متقطعاً أحياناً', ok: false },
  ];
  return [
    { icon: '✅', text: 'بث كامل بجودة 4K Ultra HD', ok: true },
    { icon: '✅', text: 'مشاهدة أكثر من شاشة في نفس الوقت', ok: true },
    { icon: '✅', text: 'جميع الخدمات تعمل بأعلى جودة ممكنة', ok: true },
    { icon: '✅', text: 'مثالي لاشتراك فليكس برو بالكامل', ok: true },
  ];
}

/* ══════════════════════════════════════
   MAIN SPEED TEST PAGE
   ══════════════════════════════════════ */
const SpeedTestPage: React.FC<SpeedTestPageProps> = ({ onBack }) => {
  const [phase, setPhase] = useState<Phase>('idle');
  const [displayValue, setDisplayValue] = useState(0);
  const [statusText, setStatusText] = useState('');
  const [results, setResults] = useState<Results | null>(null);
  const [overallProgress, setOverallProgress] = useState(0);
  const [phaseTextKey, setPhaseTextKey] = useState(0);
  const abortRef = useRef<AbortController | null>(null);
  const displayRef = useRef(0); // tracks current animated display value

  /* Smoothly animate displayValue using rAF */
  const smoothSetValue = useCallback((target: number) => {
    const from = displayRef.current;
    animateValue(from, target, 300, (v) => {
      displayRef.current = v;
      setDisplayValue(v);
    });
  }, []);

  /* ── Run full test ── */
  const runTest = useCallback(async () => {
    abortRef.current = new AbortController();
    const signal = abortRef.current.signal;
    setResults(null);
    displayRef.current = 0;
    setDisplayValue(0);
    setOverallProgress(0);

    /* Phase 1: Ping (0–20% of overall progress) */
    setPhase('ping');
    setPhaseTextKey(k => k + 1);
    setStatusText('جاري قياس زمن الاستجابة...');
    setOverallProgress(5);
    const ping = await measurePingAccurate(signal);
    smoothSetValue(ping);
    setOverallProgress(20);
    await new Promise(r => setTimeout(r, 800));

    /* Phase 2: Download (20–75% of overall progress) */
    setPhase('download');
    setPhaseTextKey(k => k + 1);
    setStatusText('جاري قياس سرعة التنزيل...');
    displayRef.current = 0;
    setDisplayValue(0);
    const download = await measureDownloadParallel((v) => {
      smoothSetValue(v);
      setOverallProgress(20 + Math.min((v / 200) * 55, 55));
    }, signal);
    smoothSetValue(download);
    setOverallProgress(75);
    await new Promise(r => setTimeout(r, 500));

    /* Phase 3: Upload (75–100% of overall progress) */
    setPhase('upload');
    setPhaseTextKey(k => k + 1);
    setStatusText('جاري قياس سرعة الرفع...');
    displayRef.current = 0;
    setDisplayValue(0);
    const upload = await measureUploadAccurate((v) => {
      smoothSetValue(v);
    }, signal);
    smoothSetValue(upload);
    setOverallProgress(100);
    await new Promise(r => setTimeout(r, 500));

    /* Done */
    setPhase('done');
    setStatusText('');
    setResults({ ping, download, upload });
  }, [smoothSetValue]);

  const resetTest = () => {
    if (abortRef.current) abortRef.current.abort();
    setPhase('idle');
    displayRef.current = 0;
    setDisplayValue(0);
    setStatusText('');
    setResults(null);
    setOverallProgress(0);
  };

  const isRunning = phase === 'ping' || phase === 'download' || phase === 'upload';

  /* Animated result card values */
  const [animatedResults, setAnimatedResults] = useState({ ping: 0, download: 0, upload: 0 });
  useEffect(() => {
    if (!results) return;
    animateValue(0, results.ping, 600, (v) => setAnimatedResults(prev => ({ ...prev, ping: Math.round(v) })));
    setTimeout(() => {
      animateValue(0, results.download, 800, (v) => setAnimatedResults(prev => ({ ...prev, download: v })));
    }, 150);
    setTimeout(() => {
      animateValue(0, results.upload, 800, (v) => setAnimatedResults(prev => ({ ...prev, upload: v })));
    }, 300);
  }, [results]);

  return (
    <div className="min-h-screen bg-background" dir="rtl">
      <div className="max-w-2xl mx-auto px-4 py-8 md:py-12">
        {/* Header with back button */}
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-muted-foreground hover:text-foreground
                     font-body text-sm transition-colors mb-8"
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none"
               stroke="currentColor" strokeWidth="2" strokeLinecap="round">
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
            displayValue={displayValue}
            phase={phase}
            onStart={runTest}
            isRunning={isRunning}
          />

          {/* Phase indicator with animated text transitions */}
          {statusText && (
            <div className="mt-6 text-center w-full max-w-xs mx-auto">
              <p
                key={phaseTextKey}
                className="font-body text-sm text-muted-foreground
                           animate-[phaseTextIn_400ms_ease_forwards]"
              >
                {statusText}
              </p>
              {/* Overall progress bar */}
              <div className="mt-3 h-1 w-full rounded-full bg-muted/30 overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${overallProgress}%`,
                    background: 'linear-gradient(90deg, #f97316, #ec4899)',
                    transition: 'width 500ms ease-out',
                  }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Results */}
        {results && (
          <div className="space-y-8">
            {/* Metric cards with staggered animation */}
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: 'سرعة التنزيل', value: animatedResults.download.toFixed(1), unit: 'Mbps', delay: 0 },
                { label: 'سرعة الرفع', value: animatedResults.upload.toFixed(1), unit: 'Mbps', delay: 150 },
                { label: 'زمن الاستجابة', value: `${animatedResults.ping}`, unit: 'ms', delay: 300 },
              ].map((m, i) => (
                <div
                  key={i}
                  className="p-4 rounded-xl text-center animate-[resultCardIn_500ms_ease-out_forwards]"
                  style={{
                    animationDelay: `${m.delay}ms`,
                    opacity: 0,
                    background: '#1a1a2e',
                    borderTop: '2px solid transparent',
                    borderImage: 'linear-gradient(90deg, #f97316, #ec4899) 1',
                    borderImageSlice: '1 0 0 0',
                    borderRadius: '12px',
                  }}
                >
                  <p className="font-body text-xs text-muted-foreground mb-1">{m.label}</p>
                  <p className="font-display text-xl font-bold text-foreground">{m.value}</p>
                  <p className="font-body text-xs text-muted-foreground">{m.unit}</p>
                </div>
              ))}
            </div>

            {/* Streaming capability analysis */}
            <div>
              <h3 className="font-display text-lg font-bold text-foreground text-center mb-4">
                ماذا يمكن لإنترنتك أن يشغّل؟
              </h3>
              <div className="space-y-3">
                {getCapabilities(results.download).map((cap, i) => (
                  <div
                    key={i}
                    className="flex items-center gap-3 p-3 rounded-xl bg-card border border-border/50
                               animate-[resultCardIn_500ms_ease-out_forwards]"
                    style={{ animationDelay: `${400 + i * 100}ms`, opacity: 0 }}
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
                className="px-8 py-3 rounded-xl font-display font-bold text-white
                           transition-all hover:brightness-110 shadow-lg"
                style={{ background: 'linear-gradient(135deg, #f97316, #ec4899)' }}
              >
                إعادة الاختبار
              </button>
            </div>

            {/* Copyright */}
            <div className="text-center pt-8 pb-4 border-t border-border/50">
              <img src="/logo-icon-transparent.png" alt="فليكس برو"
                   className="h-10 mx-auto mb-3 opacity-50" />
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
