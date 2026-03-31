import StoreLayout from '@/components/store/StoreLayout';
import { ArrowLeft, Globe, Monitor, Download } from 'lucide-react';
import iplayLogo from '@/assets/iplay-logo.jpeg';
import castoraLogo from '@/assets/castora-logo.jpeg';
import flixproLogo from '@/assets/flixpro-logo.png';
import samsungLogo from '@/assets/samsung-logo.png';
import lgLogo from '@/assets/lg-logo.jpeg';
import playerLogo from '@/assets/000player-logo.png';
import splayerLogo from '@/assets/splayer-logo.png';
import neo4kLogo from '@/assets/neo4k-logo.jpeg';
import { showBottomToast } from '@/components/ui/BottomToast';

/* ── SVG Icons ── */
const AppleIcon = ({ size = 20 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
    <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.8-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z" />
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
  <button onClick={() => copyToClipboard(value, '✓ تم النسخ')}
    className="w-full mt-2.5 p-3.5 rounded-xl bg-[rgba(255,107,43,0.08)] border border-[rgba(255,107,43,0.25)] text-center cursor-pointer hover:bg-[rgba(255,107,43,0.14)] transition-all">
    <p className="text-xs text-muted-foreground mb-1">{label}</p>
    <p className={`font-black bg-gradient-to-l from-orange-400 to-pink-500 bg-clip-text text-transparent ${large ? 'text-4xl' : 'text-2xl'}`}>{value}</p>
    <p className="text-[11px] text-muted-foreground/60 mt-1">{hint}</p>
  </button>
);

/* ── Downloader App Card ── */
const DownloaderAppCard = ({ name, code, logo }: { name: string; code: string; logo: React.ReactNode }) => (
  <div className="bg-white/[0.04] border border-white/[0.07] rounded-xl p-3.5 mb-2">
    <div className="flex items-center gap-3 mb-2.5">
      <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 overflow-hidden">
        {logo}
      </div>
      <div className="flex-1 text-right min-w-0">
        <p className="text-sm font-bold text-foreground">{name}</p>
        <p className="text-xs text-muted-foreground">استخدم كود التحميل في تطبيق Downloader</p>
      </div>
    </div>
    <CopyBox label={`كود تحميل ${name}`} value={code} hint="اضغط للنسخ" />
  </div>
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

      {/* Server Number — moved to top */}
      <SectionCard title="رقم السيرفر (DNS / Host / URL)" icon={<span className="text-lg">🔢</span>}>
        <div className="p-2.5 rounded-xl bg-[rgba(255,59,48,0.06)] border border-[rgba(255,59,48,0.18)] mb-3 flex items-start gap-2">
          <span className="text-base leading-none mt-0.5">⚠️</span>
          <p className="text-[13px] text-muted-foreground leading-relaxed">
            هذا الرقم <span className="font-bold text-foreground">مطلوب عند إعداد أي تطبيق</span>. أدخله في حقل السيرفر أو DNS أو Host أو URL لتفعيل اشتراكك.
          </p>
        </div>
        <CopyBox label="رقم السيرفر" value="6010" hint="اضغط للنسخ" large />
      </SectionCard>

      {/* Apple */}
      <SectionCard title="أجهزة Apple" icon={<span className="text-blue-400"><AppleIcon size={18} /></span>}>
        <AppButton name="iPlay Hub" label="متاح على App Store" color="transparent" url="https://apps.apple.com/us/app/iplay-hub/id6751518936" icon={<img src={iplayLogo} alt="iPlay Hub" className="w-10 h-10 rounded-xl object-cover" />} />
        <AppButton name="S Player Pro" label="متاح على App Store" color="transparent" url="https://apps.apple.com/sa/app/s-player-pro/id1616174252" icon={<img src={splayerLogo} alt="S Player Pro" className="w-10 h-10 rounded-xl object-cover" />} />
        <AppButton name="CASTORA" label="متاح على App Store" color="transparent" url="https://apps.apple.com/us/app/castora/id6760588570" icon={<img src={castoraLogo} alt="CASTORA" className="w-10 h-10 rounded-xl object-cover" />} />
      </SectionCard>

      {/* Android */}
      <SectionCard title="أجهزة Android" icon={<span className="text-lg">🤖</span>}>
        <AppButton name="S Player Pro" label="متاح على Google Play" color="transparent" url="https://play.google.com/store/apps/details?id=com.player.iptv&pli=1" icon={<img src={playerLogo} alt="S Player Pro" className="w-10 h-10 rounded-xl object-cover" />} />
        <DownloaderAppCard
          name="Neo 4K"
          code="8692982"
          logo={<img src={neo4kLogo} alt="Neo 4K" className="w-10 h-10 rounded-xl object-cover" />}
        />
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
    </div>
  </StoreLayout>
);

export default AppsPage;
