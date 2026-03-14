/**
 * Error Monitoring — captures frontend errors and reports them to admin_alerts
 */

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

let initialized = false;

async function reportError(alertData: { type: string; message: string; details: Record<string, unknown> }) {
  try {
    // Insert directly into admin_alerts via Supabase REST API (anon key, RLS allows service_role only)
    // So we use a lightweight edge function endpoint
    await fetch(`${SUPABASE_URL}/functions/v1/admin-api?action=report_error`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'apikey': SUPABASE_KEY },
      body: JSON.stringify(alertData),
    }).catch(() => {});
  } catch {
    // silently fail
  }
}

export function initErrorMonitor() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  // Unhandled JS errors
  window.addEventListener('error', (event) => {
    reportError({
      type: 'frontend_error',
      message: `خطأ في الواجهة: ${event.message}`,
      details: {
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
        stack: event.error?.stack?.slice(0, 500) || '',
        url: window.location.pathname,
        timestamp: new Date().toISOString(),
        userAgent: navigator.userAgent.slice(0, 200),
      },
    });
  });

  // Unhandled promise rejections
  window.addEventListener('unhandledrejection', (event) => {
    const message = event.reason?.message || String(event.reason).slice(0, 200);
    reportError({
      type: 'unhandled_rejection',
      message: `خطأ غير معالج: ${message}`,
      details: {
        reason: message,
        stack: event.reason?.stack?.slice(0, 500) || '',
        url: window.location.pathname,
        timestamp: new Date().toISOString(),
      },
    });
  });

  // Monitor fetch failures for API calls
  const originalFetch = window.fetch;
  window.fetch = async function (...args) {
    const url = typeof args[0] === 'string' ? args[0] : (args[0] as Request)?.url || '';
    const start = Date.now();
    try {
      const response = await originalFetch.apply(this, args);
      const elapsed = Date.now() - start;

      // Report slow API calls (>10s) or server errors
      if (url.includes('/functions/v1/') || url.includes('supabase')) {
        if (elapsed > 10000) {
          reportError({
            type: 'slow_api',
            message: `تأخر في استجابة API: ${elapsed}ms`,
            details: {
              url: url.split('?')[0],
              elapsed,
              status: response.status,
              timestamp: new Date().toISOString(),
            },
          });
        }
        if (response.status >= 500) {
          reportError({
            type: 'api_error',
            message: `خطأ في الخادم (${response.status})`,
            details: {
              url: url.split('?')[0],
              status: response.status,
              elapsed,
              timestamp: new Date().toISOString(),
            },
          });
        }
      }
      return response;
    } catch (error: any) {
      if (url.includes('/functions/v1/') || url.includes('supabase')) {
        reportError({
          type: 'network_error',
          message: `فشل الاتصال بالخادم: ${error.message}`,
          details: {
            url: url.split('?')[0],
            error: error.message,
            timestamp: new Date().toISOString(),
          },
        });
      }
      throw error;
    }
  };
}
