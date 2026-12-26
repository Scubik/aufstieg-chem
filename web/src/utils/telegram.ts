export interface TelegramWebApp {
  initData?: string;
  platform?: string;
  colorScheme?: 'light' | 'dark';
  ready: () => void;
  expand: () => void;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
  openLink?: (url: string) => void;
  openTelegramLink?: (url: string) => void;
  BackButton?: {
    show: () => void;
    hide: () => void;
    onClick: (cb: () => void) => void;
    offClick: (cb: () => void) => void;
  };
  HapticFeedback?: {
    impactOccurred: (style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft') => void;
    selectionChanged: () => void;
  };
  onEvent?: (eventType: string, cb: () => void) => void;
  offEvent?: (eventType: string, cb: () => void) => void;
}

declare global {
  interface Window {
    Telegram?: {
      WebApp?: TelegramWebApp;
    };
  }
}

export function getTgWebApp(): TelegramWebApp | undefined {
  return window.Telegram?.WebApp;
}

export function isTelegramMiniApp(): boolean {
  const tg = getTgWebApp();
  if (!tg) return false;
  return Boolean(tg.initData || (tg.platform && tg.platform !== 'unknown'));
}

export function initTelegramApp(): void {
  if (!isTelegramMiniApp()) return;
  const tg = getTgWebApp();
  if (!tg) return;
  try {
    tg.ready();
    tg.expand();
  } catch {
    // ignore outside Telegram
  }
}

export function syncTelegramChrome(isDark: boolean): void {
  const bg = isDark ? '#111315' : '#f6f6f4';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', bg);

  if (!isTelegramMiniApp()) return;
  const tg = getTgWebApp();
  if (!tg) return;
  try {
    tg.setHeaderColor?.(bg);
    tg.setBackgroundColor?.(bg);
  } catch {
    // ignore on older Telegram clients
  }
}

export function hapticLight(): void {
  if (!isTelegramMiniApp()) return;
  try {
    getTgWebApp()?.HapticFeedback?.impactOccurred('light');
  } catch {
    // ignore
  }
}

export function openExternalUrl(url: string): void {
  if (isTelegramMiniApp()) {
    const tg = getTgWebApp();
    if (tg) {
      try {
        if (url.startsWith('https://t.me/') && tg.openTelegramLink) {
          tg.openTelegramLink(url);
          return;
        }
        if (tg.openLink) {
          tg.openLink(url);
          return;
        }
      } catch {
        // fallback to window.open
      }
    }
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}
