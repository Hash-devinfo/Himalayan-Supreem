import type { StoreSettings } from '../../../api/settings';
import { useSettings } from './queries';

// The store's stock rules from Settings, for help texts and alert windows.
// null while Settings is loading (or could not load): callers fall back to plain wording.
export function useInventoryRules(): { rules: StoreSettings['inventory'] | null; ready: boolean } {
  const settings = useSettings();
  return { rules: settings.data?.settings.inventory ?? null, ready: !settings.isPending };
}

// Used before Settings has loaded, or if it fails (the server's own defaults)
export const FALLBACK_EXPIRY_WARNING_DAYS = 60;
