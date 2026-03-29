import StoreLayout from '@/components/store/StoreLayout';
import { ArrowLeft, Globe, Monitor, Download } from 'lucide-react';
import splayerLogo from '@/assets/splayer-logo.png';
import iplayLogo from '@/assets/iplay-logo.jpeg';
import castoraLogo from '@/assets/castora-logo.jpeg';
import flixproLogo from '@/assets/flixpro-logo.png';
import samsungLogo from '@/assets/samsung-logo.png';
import lgLogo from '@/assets/lg-logo.jpeg';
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

const SamsungIcon = ({ size = 20 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
    <path d="M2.81 10.62c-.07 0-.14.06-.14.14 0 .06.04.11.09.13l1.16.54c.35.16.56.44.56.82 0 .55-.39.95-1.01.95-.55 0-.93-.27-1.09-.7l.56-.23c.1.27.3.43.56.43.27 0 .44-.16.44-.41 0-.18-.1-.33-.33-.44l-1.01-.47A.77.77 0 0 1 2 10.76c0-.5.39-.89.97-.89.43 0 .77.2.95.57l-.53.24c-.1-.22-.25-.34-.46-.34zm1.86.9l.3-.87.3.87zm-.14-.42l-.55 1.58h.54l.12-.38h.72l.12.38h.56L5.5 10.2h-.01zm3.67-.22L6.6 12.46v.22h.53V11.5l.65.92v.26h.54v-1.8zm1.22 0c-.06 0-.12.05-.12.12v1.58c0 .06.05.12.12.12h.03c.06 0 .12-.05.12-.12V11.5l.68.92v.26h.54v-1.8h-.53v1.14l-.66-.93v-.21zm-1.88 0v1.8h.53v-.64h.36l.32.64h.6l-.38-.7c.2-.12.32-.33.32-.57 0-.4-.28-.53-.55-.53zm.53.42h.4c.1 0 .2.07.2.2 0 .12-.1.2-.22.2h-.38zm6.87-.42v1.34c0 .28-.17.48-.44.48s-.44-.2-.44-.48V10.88h-.54v1.34c0 .57.4.98.98.98s.98-.41.98-.98V10.88zm2.12 0v1.8h.53v-.64h.36l.32.64h.6l-.38-.7c.2-.12.32-.33.32-.57 0-.4-.28-.53-.55-.53zm.53.42h.4c.1 0 .2.07.2.2 0 .12-.1.2-.22.2h-.38zm1.6.48h.82v-.42h-.82v-.06h.92v-.42h-1.46v1.8h1.5v-.42h-.96zm-2.8-.9c-.57 0-.97.35-.97.89a.77.77 0 0 0 .46.72l1.01.47c.23.11.33.26.33.44 0 .25-.17.41-.44.41-.26 0-.46-.16-.56-.43l-.56.23c.16.43.54.7 1.09.7.62 0 1.01-.4 1.01-.95 0-.38-.21-.66-.56-.82l-1.16-.54a.15.15 0 0 1-.09-.13c0-.08.07-.14.14-.14.21 0 .36.12.46.34l.53-.24c-.18-.37-.52-.57-.95-.57zm4.74 0v1.8h1.15c.4 0 .66-.28.66-.62 0-.22-.12-.41-.31-.51.13-.1.22-.26.22-.43 0-.31-.24-.58-.58-.58h-.03zm.54.42h.35c.09 0 .16.06.16.16 0 .09-.07.16-.16.16h-.35zm0 .7h.42c.11 0 .19.08.19.19s-.08.19-.19.19h-.42z" />
  </svg>
);

const LGIcon = ({ size = 20 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18.5c-4.69 0-8.5-3.81-8.5-8.5S7.31 3.5 12 3.5s8.5 3.81 8.5 8.5-3.81 8.5-8.5 8.5z" />
    <path d="M11 7.5v5h3.5v1.5H9.5V7.5z" />
    <path d="M15.5 10v4.5h-1.5v-3h-1v3H11V10z" />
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
      <SectionCard title="تلفزيونات Samsung" icon={<img src={samsungLogo} alt="Samsung" className="w-5 h-5 rounded object-cover" />}>
        <AppButton name="FLIX PRO" label="متاح على Samsung TV" color="transparent" url="https://www.samsung.com/us/tvs/smart-tv/samsung-tv-apps-detail/?appId=3202410037061" icon={<img src={flixproLogo} alt="FLIX PRO" className="w-10 h-10 rounded-xl object-cover" />} />
      </SectionCard>

      {/* LG TV */}
      <SectionCard title="تلفزيونات LG" icon={<img src={lgLogo} alt="LG" className="w-5 h-5 rounded object-cover" />}>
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
