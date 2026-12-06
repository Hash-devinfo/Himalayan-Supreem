// Anonymous visit counting for the store's own reports (server: POST /api/analytics/events).
// Only the page path and where the visit came from are sent: no names, phones or query strings.
// A failed send is ignored; it must never get in the customer's way.

export interface VisitSource {
  referrer?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
}

const SOURCE_KEY = 'visit-source';

function cut(value: string | null | undefined, max: number): string | undefined {
  const v = value?.trim();
  return v ? v.slice(0, max) : undefined;
}

// Where this visit came from, worked out once on the first page and kept for the browser tab
export function visitSource(): VisitSource {
  try {
    const saved = sessionStorage.getItem(SOURCE_KEY);
    if (saved) return JSON.parse(saved) as VisitSource;
  } catch {
    // storage blocked: work it out again below
  }

  const params = new URLSearchParams(window.location.search);
  let referrer: string | undefined;
  try {
    // Only other websites count as a source; moving around this store does not
    if (document.referrer && new URL(document.referrer).origin !== window.location.origin) referrer = cut(document.referrer, 500);
  } catch {
    referrer = undefined;
  }
  const source: VisitSource = {
    referrer,
    utmSource: cut(params.get('utm_source'), 100),
    utmMedium: cut(params.get('utm_medium'), 100),
    utmCampaign: cut(params.get('utm_campaign'), 100),
  };
  try {
    sessionStorage.setItem(SOURCE_KEY, JSON.stringify(source));
  } catch {
    // ignore
  }
  return source;
}

function send(body: object): void {
  try {
    void fetch('/api/analytics/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      keepalive: true, // still sent if the customer leaves the page
      body: JSON.stringify(body),
    }).catch(() => undefined);
  } catch {
    // ignore
  }
}

// The same page reported twice within a second counts once (React runs effects twice in development)
let lastView = { path: '', at: 0 };

export function trackPageView(path: string): void {
  const now = Date.now();
  if (path === lastView.path && now - lastView.at < 1000) return;
  lastView = { path, at: now };
  send({ type: 'page_view', path: cut(path, 500), ...visitSource() });
}

export function trackCheckoutStart(): void {
  send({ type: 'checkout_start', path: '/checkout', ...visitSource() });
}
