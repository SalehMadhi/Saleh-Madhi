import StoreLayout from '@/components/store/StoreLayout';
import { ArrowLeft, Globe, Monitor, Download } from 'lucide-react';
import splayerLogo from '@/assets/splayer-logo.png';
import iplayLogo from '@/assets/iplay-logo.jpeg';
import castoraLogo from '@/assets/castora-logo.jpeg';
import flixproLogo from '@/assets/flixpro-logo.png';
import { showBottomToast } from '@/components/ui/BottomToast';

/* ── SVG Icons ── */
const AppleIcon = ({ size = 20 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
    <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.8-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z" />
  </svg>
);

const SPlayerIcon = ({ size = 20 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <circle cx="12" cy="12" r="10" fill="#34C759" />
    <path d="M10 8l6 4-6 4V8z" fill="white" />
  </svg>
);

const CastoraIcon = ({ size = 20 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <rect x="2" y="2" width="20" height="20" rx="6" fill="#5AC8FA" />
    <path d="M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0z" stroke="white" strokeWidth="2" fill="none" />
    <path d="M14.2 9.8A3.5 3.5 0 0 0 8.5 12" stroke="white" strokeWidth="2" strokeLinecap="round" fill="none" />
  </svg>
);

const PlayStoreIcon = ({ size = 20 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path d="M4 2.5v19l8.5-9.5L4 2.5z" fill="#4285F4" />
    <path d="M4 2.5l8.5 9.5 3-3.4L7.2 1.5c-.6-.3-1.3-.3-1.8 0L4 2.5z" fill="#EA4335" />
    <path d="M4 21.5l8.5-9.5 3 3.4-8.3 7.1c-.6.3-1.3.3-1.8 0L4 21.5z" fill="#34A853" />
    <path d="M15.5 8.6L12.5 12l3 3.4 4.2-3c.7-.4.7-1.4 0-1.8l-4.2-2z" fill="#FBBC05" />
  </svg>
);

const DownloaderIcon = ({ size = 20 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <rect x="2" y="2" width="20" height="20" rx="6" fill="#FF9500" />
    <path d="M12 7v7m0 0l-3-3m3 3l3-3M8 17h8" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const copyToClipboard = (text: string, msg: string) => {
  navigator.clipboard.writeText(text);
  showBottomToast(msg);
};

/* ── App Button ── */
const AppButton = ({ name, label, color, url, icon }: {
  name: string; label: string; color: string; url: string; icon: React.ReactNode;
}) => (
  <a href={url} target="_blank" rel="noopener noreferrer"
    className="flex items-center gap-3 p-3.5 rounded-xl bg-white/[0.04] border border-white/[0.07] hover:bg-white/[0.08] transition-all cursor-pointer no-underline group mb-2">
    <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 text-white" style={{ backgroundColor: color }}>
      {icon}
    </div>
    <div className="flex-1 text-right min-w-0">
      <p className="text-sm font-bold text-foreground">{name}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
    <ArrowLeft size={16} className="text-muted-foreground group-hover:text-foreground transition-colors shrink-0" />
  </a>
);

/* ── Section Card ── */
const SectionCard = ({ title, icon, accentClass, children }: {
  title: string; icon: React.ReactNode; accentClass?: string; children: React.ReactNode;
}) => (
  <div className={`bg-[#12121a] border border-white/[0.07] rounded-2xl p-[18px] mb-3 ${accentClass || ''}`}>
    <h3 className="flex items-center gap-2 text-[15px] font-extrabold text-foreground mb-3.5">{icon}{title}</h3>
    {children}
  </div>
);

/* ── Copy Box ── */
const CopyBox = ({ label, value, hint, large }: { label: string; value: string; hint: string; large?: boolean }) => (
  <button onClick={() => copyToClipboard(value, large ? '✓ تم نسخ رقم السيرفر' : '✓ تم نسخ الكود')}
    className="w-full mt-2.5 p-3.5 rounded-xl bg-[rgba(255,107,43,0.08)] border border-[rgba(255,107,43,0.25)] text-center cursor-pointer hover:bg-[rgba(255,107,43,0.14)] transition-all">
    <p className="text-xs text-muted-foreground mb-1">{label}</p>
    <p className={`font-black bg-gradient-to-l from-orange-400 to-pink-500 bg-clip-text text-transparent ${large ? 'text-4xl' : 'text-2xl'}`}>{value}</p>
    <p className="text-[11px] text-muted-foreground/60 mt-1">{hint}</p>
  </button>
);

const AppsPage = () => (
  <StoreLayout>
    <div className="pt-16 pb-10 px-4 max-w-lg mx-auto" dir="rtl">
      {/* Page header */}
      <h1 className="text-2xl font-black text-foreground mb-1">تطبيقاتنا</h1>
      <p className="text-sm text-muted-foreground mb-5">حمّل تطبيق المشغّل المناسب لجهازك واستمتع بتجربة بث مميزة</p>

      {/* Info banner */}
      <div className="p-3 rounded-xl bg-[rgba(0,208,132,0.06)] border border-[rgba(0,208,132,0.15)] mb-5 flex items-start gap-2">
        <span className="text-base leading-none mt-0.5">ℹ️</span>
        <p className="text-[13px] text-muted-foreground leading-relaxed">
          بعد تحميل التطبيق، سجّل دخولك باستخدام اليوزر والباسورد الخاصين بك الموجودَين في صفحة حسابي
        </p>
      </div>

      {/* Apple */}
      <SectionCard title="أجهزة Apple" icon={<span className="text-blue-400"><AppleIcon size={18} /></span>}>
        <AppButton name="iPlay Hub" label="متاح على App Store" color="transparent" url="https://apps.apple.com/us/app/iplay-hub/id6751518936" icon={<img src={iplayLogo} alt="iPlay Hub" className="w-10 h-10 rounded-xl object-cover" />} />
        <AppButton name="S Player Pro" label="متاح على App Store" color="transparent" url="https://apps.apple.com/sa/app/s-player-pro/id1616174252" icon={<img src={splayerLogo} alt="S Player Pro" className="w-10 h-10 rounded-xl object-cover" />} />
        <AppButton name="CASTORA" label="متاح على App Store" color="transparent" url="https://apps.apple.com/us/app/castora/id6760588570" icon={<img src={castoraLogo} alt="CASTORA" className="w-10 h-10 rounded-xl object-cover" />} />
      </SectionCard>

      {/* Android */}
      <SectionCard title="أجهزة Android" icon={<span className="text-lg">🤖</span>}>
        <AppButton name="S Player Pro" label="تحميل من Google Play" color="transparent" url="https://play.google.com/store/apps/details?id=com.player.iptv" icon={<img src={splayerLogo} alt="S Player Pro" className="w-10 h-10 rounded-xl object-cover" />} />
        <AppButton name="تحميل عبر Downloader" label="استخدم كود التحميل" color="#FF9500" url="http://aftv.news/6913771" icon={<DownloaderIcon size={20} />} />
        <CopyBox label="كود Downloader" value="6913771" hint="اضغط للنسخ" />
      </SectionCard>

      {/* Samsung TV */}
      <SectionCard title="تلفزيونات Samsung" icon={<span className="text-lg">📺</span>}>
        <AppButton name="FLIX PRO" label="متاح على Samsung TV" color="transparent" url="https://www.samsung.com/us/tvs/smart-tv/samsung-tv-apps-detail/?appId=3202410037061" icon={<img src={flixproLogo} alt="FLIX PRO" className="w-10 h-10 rounded-xl object-cover" />} />
      </SectionCard>

      {/* LG TV */}
      <SectionCard title="تلفزيونات LG" icon={<span className="text-lg">📺</span>}>
        <AppButton name="FLIX PRO" label="متاح على LG Content Store" color="transparent" url="https://us.lgappstv.com/main/tvapp/detail?appId=1248437" icon={<img src={flixproLogo} alt="FLIX PRO" className="w-10 h-10 rounded-xl object-cover" />} />
      </SectionCard>

      {/* Web / PC */}
      <SectionCard title="تشغيل عبر المتصفح والكمبيوتر" icon={<Monitor size={18} className="text-purple-400" />}>
        <AppButton name="تشغيل عبر المتصفح" label="Web Player" color="#AF52DE" url="https://my.splayer.in" icon={<Globe size={18} />} />
        <div>
          <AppButton name="تحميل للكمبيوتر" label="Windows" color="#007AFF" url="https://apk.splayer.in/iPlay.exe" icon={<Download size={18} />} />
          <p className="text-[11px] text-muted-foreground/50 text-center -mt-1 mb-1">يبدأ التحميل تلقائياً</p>
        </div>
      </SectionCard>

      {/* Server Number */}
      <SectionCard title="رقم السيرفر (DNS / Host / URL)" icon={<span className="text-lg">🔢</span>}>
        <CopyBox label="رقم السيرفر" value="6010" hint="اضغط للنسخ" large />
        <p className="text-xs text-muted-foreground/60 text-center mt-2">أدخل هذا الرقم في حقل السيرفر عند إعداد التطبيق</p>
      </SectionCard>
    </div>
  </StoreLayout>
);

export default AppsPage;
