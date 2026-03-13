import React, { useState, useRef, useCallback, useEffect } from 'react';
import { toast } from '@/hooks/use-toast';

/* ═══════════════════════════════════════════════════════════════
   SPEED TEST PAGE — Premium SVG gauge with accurate measurements
   Smooth rAF animations, parallel downloads, retry logic,
   quality-level streaming analysis.
   ═══════════════════════════════════════════════════════════════ */

/* Props are now optional — component uses useNavigate internally */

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
   concentric rings, glow effects.
   Slower animations for visual impact.
   ══════════════════════════════════════ */
const SpeedGauge: React.FC<{
  displayValue: number;
  phase: Phase;
  onStart: () => void;
  isRunning: boolean;
}> = ({ displayValue, phase, onStart, isRunning }) => {
  const size = 380;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 150;
  const strokeWidth = 16;
  const maxValue = 200;

  const startAngleDeg = 150;
  const sweepDeg = 240;
  const endAngleDeg = startAngleDeg + sweepDeg;

  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const polar = (angle: number, r: number) => ({
    x: cx + r * Math.cos(toRad(angle)),
    y: cy + r * Math.sin(toRad(angle)),
  });

  const arcCircumference = 2 * Math.PI * radius;
  const arcLength = (sweepDeg / 360) * arcCircumference;
  const fraction = Math.min(displayValue / maxValue, 1);
  const filledLength = arcLength * fraction;
  const dashOffset = arcLength - filledLength;

  const needleRotation = startAngleDeg + sweepDeg * fraction + 90;

  const describeArcPath = () => {
    const s = polar(startAngleDeg, radius);
    const e = polar(endAngleDeg, radius);
    const largeArc = sweepDeg > 180 ? 1 : 0;
    return `M ${s.x} ${s.y} A ${radius} ${radius} 0 ${largeArc} 1 ${e.x} ${e.y}`;
  };

  const arcPath = describeArcPath();
  const scaleLabels = [0, 10, 25, 50, 100, 200];

  return (
    <div className="relative flex items-center justify-center">
      <svg
        className="w-[280px] h-[280px] md:w-[380px] md:h-[380px]"
        viewBox={`0 0 ${size} ${size}`}
      >
        <defs>
          <linearGradient id="arcGradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#f97316" />
            <stop offset="100%" stopColor="#ec4899" />
          </linearGradient>
          <radialGradient id="needleTipGlow">
            <stop offset="0%" stopColor="#f97316" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#ec4899" stopOpacity="0" />
          </radialGradient>
          <filter id="arcGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="6" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Outer decorative ring */}
        <circle cx={cx} cy={cy} r={radius + 20} fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="1" />

        {/* Inner glow ring — pulses during test */}
        <circle
          cx={cx} cy={cy} r={radius - 20}
          fill="none" stroke="url(#arcGradient)" strokeWidth="1"
          opacity={isRunning ? 0.3 : 0.08}
          className={isRunning ? 'animate-[gaugeGlowPulse_1.5s_ease-in-out_infinite]' : ''}
        />

        {/* Background arc track */}
        <path d={arcPath} fill="none" stroke="#1e1e2e" strokeWidth={strokeWidth} strokeLinecap="round" />

        {/* Active arc fill — slower transition for visible movement */}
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
            style={{ transition: 'stroke-dashoffset 600ms cubic-bezier(0.25, 1, 0.5, 1)' }}
          />
        )}

        {/* Scale tick marks & labels */}
        {scaleLabels.map((label) => {
          const angleDeg = startAngleDeg + (label / maxValue) * sweepDeg;
          const innerTick = polar(angleDeg, radius - strokeWidth / 2 - 4);
          const outerTick = polar(angleDeg, radius + strokeWidth / 2 + 3);
          const labelPos = polar(angleDeg, radius + 28);
          const isActive = phase !== 'idle' && phase !== 'done'
            && Math.abs(displayValue - label) < (label === 0 ? 5 : label * 0.3);
          return (
            <g key={label}>
              <line
                x1={innerTick.x} y1={innerTick.y} x2={outerTick.x} y2={outerTick.y}
                stroke={isActive ? '#f97316' : 'rgba(255,255,255,0.2)'} strokeWidth="1.5"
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

        {/* Needle — slower transition for visible ascending/descending */}
        {phase !== 'idle' && (
          <g
            style={{
              transform: `rotate(${needleRotation}deg)`,
              transformOrigin: `${cx}px ${cy}px`,
              transition: 'transform 600ms cubic-bezier(0.34, 1.56, 0.64, 1)',
            }}
          >
            <line
              x1={cx} y1={cy} x2={cx} y2={cy - radius + 25}
              stroke="url(#arcGradient)" strokeWidth="2" strokeLinecap="round"
            />
            <circle cx={cx} cy={cy - radius + 25} r="4" fill="#f97316" />
            <circle cx={cx} cy={cy - radius + 25} r="8" fill="url(#needleTipGlow)" opacity="0.6" />
          </g>
        )}

        {/* Center hub */}
        <circle cx={cx} cy={cy} r="8" fill="#1e1e2e" stroke="url(#arcGradient)" strokeWidth="2" />
        <circle cx={cx} cy={cy} r="3" fill="hsl(var(--foreground))" />
      </svg>

      {/* Center content overlay */}
      <div className="absolute inset-0 flex items-center justify-center">
        {phase === 'idle' ? (
          <button
            onClick={onStart}
            className="w-20 h-20 rounded-full font-display font-bold text-lg text-white
                       flex items-center justify-center shadow-lg
                       animate-[breathe_2s_ease-in-out_infinite]"
            style={{ background: 'linear-gradient(135deg, #f97316, #ec4899)' }}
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
   With retry logic and error handling
   ══════════════════════════════════════ */

const MAX_RETRIES = 2;

async function withRetry<T>(fn: () => Promise<T>, retries = MAX_RETRIES): Promise<T> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      if (attempt === retries) throw err;
      await new Promise(r => setTimeout(r, 500));
    }
  }
  throw new Error('Max retries exceeded');
}

async function measurePingAccurate(signal?: AbortSignal): Promise<number> {
  const samples: number[] = [];
  for (let i = 0; i < 5; i++) {
    if (signal?.aborted) throw new Error('Aborted');
    const t = performance.now();
    const res = await fetch('https://speed.cloudflare.com/__down?bytes=0', {
      cache: 'no-store', method: 'HEAD', signal,
    });
    if (!res.ok) throw new Error(`Ping failed: ${res.status}`);
    samples.push(performance.now() - t);
    await new Promise(r => setTimeout(r, 200));
  }
  samples.sort((a, b) => a - b);
  samples.pop(); // remove highest outlier
  return Math.round(samples.reduce((a, b) => a + b, 0) / samples.length);
}

async function measureDownloadParallel(
  onProgress: (mbps: number) => void,
  signal?: AbortSignal
): Promise<number> {
  const startTime = performance.now();
  let totalBytesReceived = 0;
  let hasData = false;

  const streams = Array(4).fill(null).map(() =>
    fetch('https://speed.cloudflare.com/__down?bytes=6250000', {
      cache: 'no-store', signal,
    }).then(async (res) => {
      if (!res.ok) throw new Error(`Download failed: ${res.status}`);
      const reader = res.body!.getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        hasData = true;
        totalBytesReceived += value.byteLength;
        const elapsed = (performance.now() - startTime) / 1000;
        if (elapsed > 0.1) {
          const currentMbps = (totalBytesReceived * 8) / elapsed / 1_000_000;
          onProgress(currentMbps);
        }
      }
    })
  );

  await Promise.all(streams);
  if (!hasData) throw new Error('No download data received');
  const totalElapsed = (performance.now() - startTime) / 1000;
  return totalElapsed > 0 ? (totalBytesReceived * 8) / totalElapsed / 1_000_000 : 0;
}

async function measureUploadAccurate(
  onProgress: (mbps: number) => void,
  signal?: AbortSignal
): Promise<number> {
  const blob = new Blob([new ArrayBuffer(2_000_000)]);
  const startTime = performance.now();

  const res = await fetch('https://speed.cloudflare.com/__up', {
    method: 'POST', body: blob, cache: 'no-store', signal,
  });
  if (!res.ok) throw new Error(`Upload failed: ${res.status}`);

  const elapsed = (performance.now() - startTime) / 1000;
  const speedMbps = elapsed > 0 ? (blob.size * 8) / elapsed / 1_000_000 : 0;
  onProgress(speedMbps);
  return speedMbps;
}

/* ══════════════════════════════════════
   STREAMING CAPABILITY ANALYSIS
   Quality levels: ممتاز، جيد جداً، جيد، ضعيف
   ══════════════════════════════════════ */

type QualityLevel = 'excellent' | 'very-good' | 'good' | 'weak';

interface CapabilityRow {
  text: string;
  quality: QualityLevel;
}

function getQualityLabel(q: QualityLevel): string {
  switch (q) {
    case 'excellent': return 'ممتاز';
    case 'very-good': return 'جيد جداً';
    case 'good': return 'جيد';
    case 'weak': return 'ضعيف';
  }
}

function getQualityColor(q: QualityLevel): string {
  switch (q) {
    case 'excellent': return 'bg-success/20 text-success';
    case 'very-good': return 'bg-primary/20 text-primary';
    case 'good': return 'bg-gold/20 text-gold';
    case 'weak': return 'bg-destructive/20 text-destructive';
  }
}

function getQualityIcon(q: QualityLevel): string {
  switch (q) {
    case 'excellent': return '✅';
    case 'very-good': return '👍';
    case 'good': return '⚠️';
    case 'weak': return '❌';
  }
}

function getOverallRating(speed: number): { label: string; color: string } {
  if (speed >= 25) return { label: 'ممتاز', color: 'text-success' };
  if (speed >= 10) return { label: 'جيد جداً', color: 'text-primary' };
  if (speed >= 5) return { label: 'جيد', color: 'text-gold' };
  return { label: 'ضعيف', color: 'text-destructive' };
}

function getCapabilities(speed: number): CapabilityRow[] {
  if (speed < 3) return [
    { text: 'البث غير مستقر — سرعتك منخفضة جداً', quality: 'weak' },
    { text: 'قد تواجه انقطاعاً مستمراً في جميع الخدمات', quality: 'weak' },
  ];
  if (speed < 5) return [
    { text: 'بث القنوات المباشرة بجودة SD', quality: 'good' },
    { text: 'مشاهدة المسلسلات بجودة SD', quality: 'good' },
    { text: 'الأفلام قد تتوقف للتحميل أثناء المشاهدة', quality: 'weak' },
  ];
  if (speed < 10) return [
    { text: 'بث القنوات المباشرة بجودة HD', quality: 'very-good' },
    { text: 'مشاهدة المسلسلات بجودة HD', quality: 'very-good' },
    { text: 'الأفلام بجودة Full HD قد تكون غير مستقرة', quality: 'good' },
    { text: 'بث 4K غير متاح بهذه السرعة', quality: 'weak' },
  ];
  if (speed < 25) return [
    { text: 'بث القنوات المباشرة بجودة Full HD', quality: 'excellent' },
    { text: 'مشاهدة الأفلام بجودة Full HD', quality: 'excellent' },
    { text: 'المسلسلات بجودة 4K', quality: 'very-good' },
    { text: 'بث 4K للأفلام قد يكون متقطعاً أحياناً', quality: 'good' },
  ];
  return [
    { text: 'بث كامل بجودة 4K Ultra HD', quality: 'excellent' },
    { text: 'مشاهدة أكثر من شاشة في نفس الوقت', quality: 'excellent' },
    { text: 'جميع الخدمات تعمل بأعلى جودة ممكنة', quality: 'excellent' },
    { text: 'مثالي لاشتراك فليكس برو بالكامل', quality: 'excellent' },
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
  const displayRef = useRef(0);

  /* Smoothly animate displayValue — slower 600ms for visible movement */
  const smoothSetValue = useCallback((target: number) => {
    const from = displayRef.current;
    animateValue(from, target, 600, (v) => {
      displayRef.current = v;
      setDisplayValue(v);
    });
  }, []);

  /* ── Run full test with retry and error handling ── */
  const runTest = useCallback(async () => {
    abortRef.current = new AbortController();
    const signal = abortRef.current.signal;
    setResults(null);
    displayRef.current = 0;
    setDisplayValue(0);
    setOverallProgress(0);

    try {
      /* Phase 1: Ping */
      setPhase('ping');
      setPhaseTextKey(k => k + 1);
      setStatusText('جاري قياس زمن الاستجابة...');
      setOverallProgress(5);
      const ping = await withRetry(() => measurePingAccurate(signal));
      smoothSetValue(ping);
      setOverallProgress(20);
      await new Promise(r => setTimeout(r, 1000));

      /* Phase 2: Download */
      setPhase('download');
      setPhaseTextKey(k => k + 1);
      setStatusText('جاري قياس سرعة التنزيل...');
      displayRef.current = 0;
      setDisplayValue(0);
      const download = await withRetry(() => measureDownloadParallel((v) => {
        smoothSetValue(v);
        setOverallProgress(20 + Math.min((v / 200) * 55, 55));
      }, signal));
      smoothSetValue(download);
      setOverallProgress(75);
      await new Promise(r => setTimeout(r, 800));

      /* Phase 3: Upload */
      setPhase('upload');
      setPhaseTextKey(k => k + 1);
      setStatusText('جاري قياس سرعة الرفع...');
      displayRef.current = 0;
      setDisplayValue(0);
      const upload = await withRetry(() => measureUploadAccurate((v) => {
        smoothSetValue(v);
      }, signal));
      smoothSetValue(upload);
      setOverallProgress(100);
      await new Promise(r => setTimeout(r, 800));

      /* Done */
      setPhase('done');
      setStatusText('');
      setResults({ ping, download, upload });
    } catch (err) {
      /* If aborted by user, silently reset */
      if (signal.aborted) return;

      /* Show error toast */
      toast({
        title: 'فشل في الاختبار',
        description: 'تعذّر إكمال اختبار السرعة. تحقق من اتصالك بالإنترنت وحاول مرة أخرى.',
        variant: 'destructive',
      });
      resetTest();
    }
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
    animateValue(0, results.ping, 800, (v) => setAnimatedResults(prev => ({ ...prev, ping: Math.round(v) })));
    setTimeout(() => {
      animateValue(0, results.download, 1000, (v) => setAnimatedResults(prev => ({ ...prev, download: v })));
    }, 200);
    setTimeout(() => {
      animateValue(0, results.upload, 1000, (v) => setAnimatedResults(prev => ({ ...prev, upload: v })));
    }, 400);
  }, [results]);

  const rating = results ? getOverallRating(results.download) : null;

  return (
    <div className="min-h-screen bg-background" dir="rtl">
      {/* pt-20 accounts for the fixed navbar height */}
      <div className="max-w-2xl mx-auto px-4 pt-20 pb-8 md:pt-24 md:pb-12">
        {/* Page title — pushed down with extra margin */}
        <div className="text-center mb-8 mt-4">
          <h1 className="font-display text-2xl md:text-4xl font-black text-foreground mb-2">
            تحليل قوة الإنترنت
          </h1>
          <p className="font-body text-sm text-muted-foreground">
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

          {/* Phase indicator */}
          {statusText && (
            <div className="mt-6 text-center w-full max-w-xs mx-auto">
              <p
                key={phaseTextKey}
                className="font-body text-sm text-muted-foreground animate-[phaseTextIn_400ms_ease_forwards]"
              >
                {statusText}
              </p>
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
            {/* Overall rating badge */}
            {rating && (
              <div className="text-center animate-[resultCardIn_500ms_ease-out_forwards]" style={{ opacity: 0 }}>
                <p className="font-body text-sm text-muted-foreground mb-1">التقييم العام</p>
                <p className={`font-display text-3xl font-black ${rating.color}`}>
                  {rating.label}
                </p>
              </div>
            )}

            {/* Metric cards */}
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: 'سرعة التنزيل', value: animatedResults.download.toFixed(1), unit: 'Mbps', delay: 100 },
                { label: 'سرعة الرفع', value: animatedResults.upload.toFixed(1), unit: 'Mbps', delay: 250 },
                { label: 'زمن الاستجابة', value: `${animatedResults.ping}`, unit: 'ms', delay: 400 },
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

            {/* Streaming capability analysis with quality levels */}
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
                    style={{ animationDelay: `${500 + i * 120}ms`, opacity: 0 }}
                  >
                    <span className="text-xl shrink-0">{getQualityIcon(cap.quality)}</span>
                    <span className="font-body text-sm text-foreground flex-1">{cap.text}</span>
                    <span className={`px-2.5 py-1 rounded-full text-xs font-display font-bold whitespace-nowrap ${getQualityColor(cap.quality)}`}>
                      {getQualityLabel(cap.quality)}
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
