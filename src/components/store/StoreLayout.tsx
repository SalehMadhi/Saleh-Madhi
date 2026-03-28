import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import logoIcon from '@/assets/logo-icon-transparent.png';
import {
  Home, Crown, Gift, Gauge, Trophy, Monitor,
  HelpCircle, FileText, UserCircle,
} from 'lucide-react';

/* ═══════════════════════════════════════════
   STORE LAYOUT — Route-aware sidebar + navbar
   Uses useNavigate/useLocation for URL routing
   ═══════════════════════════════════════════ */

/* ── Route → section mapping ── */
const ROUTE_MAP: Record<string, string> = {
  '/': 'store',
  '/channels': 'live',
  '/movies': 'vod',
  '/series': 'series',
  '/speed': 'speedtest',
  '/free-trial': 'trial',
  '/faq': 'store',
  '/privacy': 'store',
  '/pricing': 'store',
};

const SECTION_ROUTE: Record<string, string> = {
  store: '/',
  live: '/channels',
  vod: '/movies',
  series: '/series',
  speedtest: '/speed',
  trial: '/free-trial',
};

const CONTENT_SECTIONS = ['live', 'vod', 'series'];

interface StoreLayoutProps {
  children: React.ReactNode;
}

/* ── Sidebar Section Header ── */
const SectionHeader: React.FC<{ label: string }> = ({ label }) => (
  <p className="px-5 pt-5 pb-2 font-display text-[11px] font-bold text-muted-foreground/50 tracking-widest uppercase select-none">
    {label}
  </p>
);

/* ── Sidebar Menu Item ── */
const MenuItem: React.FC<{
  icon?: string;
  label: string;
  active?: boolean;
  badge?: string;
  accent?: boolean;
  customIcon?: React.ReactNode;
  lucideIcon?: React.ReactNode;
  onClick: () => void;
}> = ({ icon, label, active, badge, accent, customIcon, lucideIcon, onClick }) => (
  <button
    onClick={onClick}
    className={`w-full flex items-center gap-2.5 px-5 py-2 font-display text-[13px] transition-all ${
      active
        ? 'bg-primary/10 text-primary'
        : accent
        ? 'text-primary hover:bg-primary/5'
        : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
    }`}
  >
    {lucideIcon ? (
      <span className="w-5 text-center flex items-center justify-center">{lucideIcon}</span>
    ) : customIcon ? (
      <span className="w-5 text-center flex items-center justify-center">{customIcon}</span>
    ) : (
      <span className="text-base w-5 text-center">{icon}</span>
    )}
    <span className="flex-1 text-right">{label}</span>
    {badge && (
      <span className="px-1.5 py-0.5 rounded-full bg-primary/20 text-primary text-[9px] font-bold animate-pulse">
        {badge}
      </span>
    )}
  </button>
);

const StoreLayout: React.FC<StoreLayoutProps> = ({ children }) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  /* ── Derive active section from current URL ── */
  const activeSection = ROUTE_MAP[location.pathname] || 'store';
  const isContentSection = CONTENT_SECTIONS.includes(activeSection);

  const handleNav = (section: string) => {
    const route = SECTION_ROUTE[section] || '/';
    navigate(route);
    setSidebarOpen(false);
  };

  return (
    <div className="min-h-screen bg-background" dir="rtl">
      {/* ── Fixed Transparent Navbar ── */}
      {!isContentSection && (
        <header className="fixed top-0 left-0 right-0 z-[100] transition-all duration-300 navbar-scroll">
          <div className="flex items-center gap-3 px-4 py-3">
            {/* Hamburger menu */}
            <button
              onClick={() => setSidebarOpen(true)}
              className="w-9 h-9 rounded-lg flex items-center justify-center text-foreground/80 hover:text-foreground hover:bg-white/10 transition-colors"
            >
              <svg width="22" height="22" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M3 5H17M3 10H17M3 15H17" />
              </svg>
            </button>

            {/* Logo in navbar */}
            <div className="flex items-center gap-2.5 flex-1 cursor-pointer" onClick={() => navigate('/')}>
              <img src={logoIcon} alt="فليكس برو" className="h-9 w-9 object-contain" />
              <div>
                <h1 className="font-display text-base font-bold text-foreground leading-tight">فليكس برو</h1>
                <p className="font-body text-[10px] text-muted-foreground/70 leading-none">متجر سوبريم</p>
              </div>
            </div>

            {/* Circular action icons */}
            {activeSection === 'store' && (
              <div className="flex items-center gap-2">
                {/* Speed test icon */}
                <button
                  onClick={() => navigate('/speed')}
                  className="w-9 h-9 rounded-full bg-muted/60 backdrop-blur-sm border border-border/30 flex items-center justify-center text-muted-foreground hover:text-primary hover:bg-primary/10 hover:border-primary/30 transition-all"
                  title="اختبار السرعة"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 2a10 10 0 1 0 10 10" />
                    <path d="M12 12l6-6" />
                    <circle cx="12" cy="12" r="2" />
                  </svg>
                </button>
                {/* Account icon */}
                <button
                  onClick={() => navigate('/my-account')}
                  className="w-9 h-9 rounded-full bg-muted/60 backdrop-blur-sm border border-border/30 flex items-center justify-center text-muted-foreground hover:text-primary hover:bg-primary/10 hover:border-primary/30 transition-all"
                  title="حسابي"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="8" r="4" />
                    <path d="M20 21a8 8 0 1 0-16 0" />
                  </svg>
                </button>
              </div>
            )}

            {/* Back to store button (non-store, non-content sections) */}
            {activeSection !== 'store' && (
              <button
                onClick={() => navigate('/')}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 backdrop-blur-sm text-foreground/80 hover:text-foreground hover:bg-white/20 font-body text-xs transition-all"
              >
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <path d="M5 3L9 7L5 11" />
                </svg>
                رجوع للمتجر
              </button>
            )}
          </div>
          {/* Thin gradient bottom border */}
          <div className="h-[1px] bg-gradient-to-l from-transparent via-primary/30 to-transparent" />
        </header>
      )}

      {/* ── Mobile Sidebar Overlay ── */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-background/60 backdrop-blur-sm z-[110]" onClick={() => setSidebarOpen(false)} />
      )}

      {/* ── Sidebar ── */}
      <aside
        className={`fixed top-0 right-0 h-full z-[120] bg-card border-l border-border/50 flex flex-col transition-transform duration-300 w-72 ${
          sidebarOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {/* Sidebar header */}
        <div className="p-4 border-b border-border/50 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <img src={logoIcon} alt="فليكس برو" width={36} height={36} className="w-9 h-9 object-contain" />
            <div>
              <h2 className="font-display text-lg font-bold text-foreground tracking-wide">فليكس برو</h2>
              <p className="font-body text-[10px] text-muted-foreground">متجر سوبريم</p>
            </div>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M4 4L12 12M12 4L4 12" />
            </svg>
          </button>
        </div>

        {/* Sidebar nav */}
        <nav className="flex-1 overflow-y-auto">
          {/* Section: الباقات والمميزات */}
          <SectionHeader label="الباقات والمميزات" />
          <MenuItem
            lucideIcon={<Home size={17} />}
            label="الشاشة الرئيسية"
            active={activeSection === 'store'}
            onClick={() => handleNav('store')}
          />
          <div className="mx-5 h-px bg-border/20" />
          <MenuItem
            lucideIcon={<Crown size={17} />}
            label="الباقات"
            active={location.pathname === '/pricing'}
            onClick={() => { navigate('/pricing'); setSidebarOpen(false); }}
          />
          <div className="mx-5 h-px bg-border/20" />
          <MenuItem
            lucideIcon={<Gift size={17} />}
            label="تجربة مجانية"
            badge="جديد"
            active={activeSection === 'trial'}
            onClick={() => handleNav('trial')}
          />
          <div className="mx-5 h-px bg-border/20" />
          <MenuItem
            lucideIcon={<Gauge size={17} />}
            label="اختبار سرعة الإنترنت"
            active={activeSection === 'speedtest'}
            onClick={() => handleNav('speedtest')}
          />
          <div className="mx-5 h-px bg-border/20" />
          <MenuItem
            lucideIcon={<Trophy size={17} />}
            label="مباريات اليوم"
            active={location.pathname === '/matches'}
            onClick={() => { navigate('/matches'); setSidebarOpen(false); }}
          />

          {/* Divider */}
          <div className="mx-5 my-1.5 h-px bg-border/30" />

          {/* Section: تصفح المحتوى */}
          <SectionHeader label="تصفح المحتوى" />
          <MenuItem
            lucideIcon={<Monitor size={17} />}
            label="تصفح المحتوى قبل الاشتراك"
            active={CONTENT_SECTIONS.includes(activeSection)}
            onClick={() => { navigate('/channels'); setSidebarOpen(false); }}
          />

          {/* Divider */}
          <div className="mx-5 my-1.5 h-px bg-border/30" />

          {/* Section: معلومات */}
          <SectionHeader label="معلومات" />
          <MenuItem
            lucideIcon={<HelpCircle size={17} />}
            label="الأسئلة الشائعة"
            active={location.pathname === '/faq'}
            onClick={() => { navigate('/faq'); setSidebarOpen(false); }}
          />
          <div className="mx-5 h-px bg-border/20" />
          <MenuItem
            lucideIcon={<FileText size={17} />}
            label="سياسة الاستخدام"
            active={location.pathname === '/privacy'}
            onClick={() => { navigate('/privacy'); setSidebarOpen(false); }}
          />
          <div className="mx-5 h-px bg-border/20" />
          <MenuItem
            lucideIcon={<UserCircle size={17} />}
            label="حسابي"
            active={location.pathname === '/my-account'}
            onClick={() => { navigate('/my-account'); setSidebarOpen(false); }}
          />

          {/* Divider */}
          <div className="mx-5 my-1.5 h-px bg-border/30" />

          {/* Section: تواصل معنا */}
          <SectionHeader label="تواصل معنا" />
          <MenuItem
            icon=""
            label="إنستغرام"
            onClick={() => window.open('https://instagram.com/FLIXPRO.KSA', '_blank')}
            customIcon={
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" className="text-pink-400">
                <rect x="2" y="2" width="20" height="20" rx="5" stroke="currentColor" strokeWidth="1.5"/>
                <circle cx="12" cy="12" r="5" stroke="currentColor" strokeWidth="1.5"/>
                <circle cx="17.5" cy="6.5" r="1.5" fill="currentColor"/>
              </svg>
            }
          />
          <div className="mx-5 h-px bg-border/20" />
          <MenuItem
            icon=""
            label="واتساب"
            onClick={() => window.open('https://wa.me/966506936877', '_blank')}
            customIcon={
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" className="text-emerald-500">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/>
                <path d="M12 0C5.373 0 0 5.373 0 12c0 2.12.553 4.113 1.519 5.845L.055 23.455a.5.5 0 0 0 .6.6l5.61-1.464A11.948 11.948 0 0 0 12 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 22a9.94 9.94 0 0 1-5.376-1.568l-.386-.23-3.325.868.884-3.234-.252-.4A9.96 9.96 0 0 1 2 12C2 6.477 6.477 2 12 2s10 4.477 10 10-4.477 10-10 10z"/>
              </svg>
            }
          />
        </nav>

        {/* Footer */}
        <div className="p-3 border-t border-border/50 shrink-0">
          <p className="text-center font-body text-[10px] text-muted-foreground/50">الإصدار 2.3.0</p>
        </div>
      </aside>

      {/* ── Main Content ── */}
      <main className="min-h-screen">
        {children}
      </main>
    </div>
  );
};

export default StoreLayout;
