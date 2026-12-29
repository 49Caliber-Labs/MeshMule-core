export interface InAppReviewOptions {
  force?: boolean;
  minLaunches?: number;
  cooldownDays?: number;
}

const LAUNCH_COUNT_KEY = 'caliber49_review_launch_count_v1';
const LAST_PROMPT_KEY = 'caliber49_review_last_prompt_ms_v1';

interface CapacitorWindow extends Window {
  Capacitor?: {
    Plugins?: {
      InAppReview?: {
        requestReview: () => Promise<{ launched?: boolean }>;
      };
    };
  };
}

export function getPlayStoreReviewUrl(packageId: string): string {
  return `https://play.google.com/store/apps/details?id=${encodeURIComponent(packageId)}&showAllReviews=true`;
}

export function openPlayStoreReviewUrl(packageId: string): void {
  if (typeof window === 'undefined') return;
  window.open(getPlayStoreReviewUrl(packageId), '_blank', 'noopener,noreferrer');
}

export async function requestNativeInAppReview(
  packageId: string,
  options: InAppReviewOptions = {}
): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  const minLaunches = options.minLaunches ?? 3;
  const cooldownMs = (options.cooldownDays ?? 30) * 24 * 60 * 60 * 1000;
  const now = Date.now();

  try {
    const prevCount = Number(window.localStorage.getItem(LAUNCH_COUNT_KEY) || 0);
    const nextCount = Number.isFinite(prevCount) ? prevCount + 1 : 1;
    window.localStorage.setItem(LAUNCH_COUNT_KEY, String(nextCount));

    if (!options.force) {
      if (nextCount < minLaunches) return false;
      const lastMs = Number(window.localStorage.getItem(LAST_PROMPT_KEY) || 0);
      if (Number.isFinite(lastMs) && lastMs > 0 && now - lastMs < cooldownMs) return false;
    }
  } catch {}

  const plugin = (window as CapacitorWindow).Capacitor?.Plugins?.InAppReview;
  if (plugin && typeof plugin.requestReview === 'function') {
    try {
      const res = await plugin.requestReview();
      try {
        window.localStorage.setItem(LAST_PROMPT_KEY, String(now));
      } catch {}
      return Boolean(res?.launched !== false);
    } catch {
      if (options.force) {
        openPlayStoreReviewUrl(packageId);
        return true;
      }
      return false;
    }
  }

  if (options.force) {
    openPlayStoreReviewUrl(packageId);
    return true;
  }
  return false;
}
