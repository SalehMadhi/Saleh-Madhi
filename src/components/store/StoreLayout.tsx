import React, { useState } from 'react';

type Section = 'store' | 'live' | 'vod' | 'series';

interface StoreLayoutProps {
  activeSection: Section;
  onNavigate: (section: Section) => void;
  children: React.ReactNode;
}

const WA_LINK = 'https://wa.me/966506936877';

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
        className={`fixed md:static top-0 right-0 h-full z-40 bg-card border-l border-border flex flex-col transition-all duration-300 overflow-hidden ${
          sidebarOpen ? 'w-64' : 'w-0 md:w-64'
        }`}
      >
        {/* Brand */}
        <div className="p-4 border-b border-border flex items-center justify-between shrink-0">
          <div>
            <h1 className="font-display text-xl font-bold text-foreground">SUPREME</h1>
            <p className="font-body text-xs text-muted-foreground">متجر سوبريم</p>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="w-8 h-8 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors md:hidden"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M4 4L12 12M12 4L4 12" />
            </svg>
          </button>
        </div>

        {/* Nav Items */}
        <nav className="flex-1 overflow-y-auto py-2">
          {/* الباقات */}
          <button
            onClick={() => { handleNav('store'); setTimeout(() => document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' }), 100); }}
            className={`w-full flex items-center gap-3 px-4 py-3 font-display text-sm transition-all ${
              activeSection === 'store'
                ? 'text-muted-foreground hover:bg-muted hover:text-foreground'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            }`}
          >
            <span className="text-lg">📦</span>
            <span>الباقات</span>
          </button>

          {/* الأسئلة الشائعة */}
          <button
            onClick={() => { handleNav('store'); setTimeout(() => document.getElementById('faq')?.scrollIntoView({ behavior: 'smooth' }), 100); }}
            className="w-full flex items-center gap-3 px-4 py-3 font-display text-sm text-muted-foreground hover:bg-muted hover:text-foreground transition-all"
          >
            <span className="text-lg">❓</span>
            <span>الأسئلة الشائعة</span>
          </button>

          <div className="mx-4 my-3 h-px bg-border" />

          {/* لتصفح الاشتراك */}
          <p className="px-4 py-2 font-display text-xs text-muted-foreground/60">لتصفح الاشتراك</p>

          <button
            onClick={() => setBrowseOpen(!browseOpen)}
            className="w-full flex items-center justify-between px-4 py-3 font-display text-sm text-muted-foreground hover:bg-muted hover:text-foreground transition-all"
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
              className={`transition-transform ${browseOpen ? 'rotate-180' : ''}`}
            >
              <path d="M3 5L7 9L11 5" />
            </svg>
          </button>

          {browseOpen && (
            <div className="pr-8 space-y-0.5">
              {[
                { key: 'live' as Section, label: 'القنوات', icon: '📺' },
                { key: 'vod' as Section, label: 'الأفلام', icon: '🎬' },
                { key: 'series' as Section, label: 'المسلسلات', icon: '📀' },
              ].map(item => (
                <button
                  key={item.key}
                  onClick={() => handleNav(item.key)}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 font-display text-sm transition-all rounded-md mx-1 ${
                    activeSection === item.key
                      ? 'bg-primary/10 text-primary'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground'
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
        <div className="p-3 border-t border-border shrink-0 space-y-2">
          <a
            href={WA_LINK}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-success text-success-foreground font-display text-sm hover:bg-success/90 transition-all"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z" />
            </svg>
            تواصل معنا
          </a>
          <p className="text-center font-body text-xs text-muted-foreground">الإصدار 2.3.0</p>
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 flex flex-col min-h-screen overflow-hidden">
        {/* Top Bar */}
        <header className="border-b border-border bg-card/50 px-4 py-3 flex items-center gap-3 shrink-0">
          <button
            onClick={() => setSidebarOpen(true)}
            className="w-9 h-9 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors md:hidden"
          >
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M3 5H17M3 10H17M3 15H17" />
            </svg>
          </button>

          {activeSection !== 'store' && (
            <button
              onClick={() => onNavigate('store')}
              className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground font-body text-sm transition-colors"
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M6 12L10 8L6 4" />
              </svg>
              رجوع للمتجر
            </button>
          )}

          <h2 className="font-display text-sm text-foreground">
            {activeSection === 'store' && 'الرئيسية'}
            {activeSection === 'live' && 'القنوات المباشرة'}
            {activeSection === 'vod' && 'الأفلام'}
            {activeSection === 'series' && 'المسلسلات'}
          </h2>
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
