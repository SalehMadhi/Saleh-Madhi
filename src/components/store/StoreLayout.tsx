import React, { useState } from 'react';
import logoIcon from '@/assets/logo-icon.png';

type Section = 'store' | 'live' | 'vod' | 'series' | 'trial';

interface StoreLayoutProps {
  activeSection: Section;
  onNavigate: (section: Section) => void;
  children: React.ReactNode;
}

const StoreLayout: React.FC<StoreLayoutProps> = ({ activeSection, onNavigate, children }) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [browseOpen, setBrowseOpen] = useState(false);

  const handleNav = (section: Section) => {
    onNavigate(section);
    setSidebarOpen(false);
    setBrowseOpen(false);
  };

  return (
    <div className="min-h-screen bg-background flex" dir="rtl">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-background/60 backdrop-blur-sm z-30 md:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed md:static top-0 right-0 h-full z-40 bg-card border-l border-border/50 flex flex-col transition-all duration-300 overflow-hidden ${
          sidebarOpen ? 'w-64' : 'w-0 md:w-64'
        }`}
      >
        {/* Brand */}
        <div className="p-4 border-b border-border/50 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <img src={logoIcon} alt="سوبريم" width={36} height={36} className="w-9 h-9 object-contain" />
            <div>
              <h1 className="font-display text-lg font-bold text-foreground tracking-wide">SUPREME</h1>
              <p className="font-body text-[10px] text-muted-foreground">متجر سوبريم</p>
            </div>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors md:hidden"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M4 4L12 12M12 4L4 12" />
            </svg>
          </button>
        </div>

        {/* Nav Items */}
        <nav className="flex-1 overflow-y-auto py-3">
          {/* الباقات */}
          <button
            onClick={() => { handleNav('store'); setTimeout(() => document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' }), 100); }}
            className="w-full flex items-center gap-3 px-4 py-3 font-display text-sm text-muted-foreground hover:bg-muted/50 hover:text-foreground transition-all rounded-lg mx-1"
          >
            <span className="text-lg">📦</span>
            <span>الباقات</span>
          </button>

          {/* الأسئلة الشائعة */}
          <button
            onClick={() => { handleNav('store'); setTimeout(() => document.getElementById('faq')?.scrollIntoView({ behavior: 'smooth' }), 100); }}
            className="w-full flex items-center gap-3 px-4 py-3 font-display text-sm text-muted-foreground hover:bg-muted/50 hover:text-foreground transition-all rounded-lg mx-1"
          >
            <span className="text-lg">❓</span>
            <span>الأسئلة الشائعة</span>
          </button>

          <div className="mx-4 my-4 h-px bg-border/50" />

          {/* لتصفح الاشتراك */}
          <p className="px-4 py-2 font-display text-xs text-muted-foreground/50 tracking-wide">لتصفح الاشتراك</p>

          <button
            onClick={() => setBrowseOpen(!browseOpen)}
            className="w-full flex items-center justify-between px-4 py-3 font-display text-sm text-muted-foreground hover:bg-muted/50 hover:text-foreground transition-all rounded-lg mx-1"
          >
            <div className="flex items-center gap-3">
              <span className="text-lg">🎛️</span>
              <span>القنوات والأفلام والمسلسلات</span>
            </div>
            <svg
              width="14"
              height="14"
              viewBox="0 0 14 14"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              className={`transition-transform duration-200 ${browseOpen ? 'rotate-180' : ''}`}
            >
              <path d="M3 5L7 9L11 5" />
            </svg>
          </button>

          {browseOpen && (
            <div className="pr-8 space-y-1 mt-1">
              {[
                { key: 'live' as Section, label: 'القنوات', icon: '📺' },
                { key: 'vod' as Section, label: 'الأفلام', icon: '🎬' },
                { key: 'series' as Section, label: 'المسلسلات', icon: '📀' },
              ].map(item => (
                <button
                  key={item.key}
                  onClick={() => handleNav(item.key)}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 font-display text-sm transition-all rounded-lg mx-1 ${
                    activeSection === item.key
                      ? 'bg-primary/10 text-primary'
                      : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
                  }`}
                >
                  <span className="text-base">{item.icon}</span>
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          )}
        </nav>

        {/* Footer */}
        <div className="p-3 border-t border-border/50 shrink-0">
          <p className="text-center font-body text-[10px] text-muted-foreground/50">الإصدار 2.3.0</p>
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 flex flex-col min-h-screen overflow-hidden">
        {/* Top Bar */}
        <header className="border-b border-border/50 bg-card/30 backdrop-blur-sm px-4 py-3 flex items-center gap-3 shrink-0">
          <button
            onClick={() => setSidebarOpen(true)}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors md:hidden"
          >
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M3 5H17M3 10H17M3 15H17" />
            </svg>
          </button>

          <h2 className="font-display text-sm text-foreground flex-1">
            {activeSection === 'store' && 'متجر سوبريم'}
            {activeSection === 'live' && 'القنوات المباشرة'}
            {activeSection === 'vod' && 'الأفلام'}
            {activeSection === 'series' && 'المسلسلات'}
          </h2>

          {activeSection !== 'store' && (
            <button
              onClick={() => onNavigate('store')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-muted/60 text-muted-foreground hover:text-foreground hover:bg-muted font-body text-xs transition-all"
            >
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M5 3L9 7L5 11" />
              </svg>
              رجوع للمتجر
            </button>
          )}
        </header>

        {/* Content */}
        <main className="flex-1 overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  );
};

export default StoreLayout;
