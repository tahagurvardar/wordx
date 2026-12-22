// Display preferences kept in this browser. Applied to <html> data attributes so
// CSS can switch tokens without a render.
export const PREFERENCES_KEY = "wordx:preferences:v1";
export type ThemePreference = "dark" | "light" | "system";
export type MotionPreference = "system" | "reduced";
export interface Preferences { theme: ThemePreference; motion: MotionPreference; }
export const DEFAULT_PREFERENCES: Preferences = { theme: "dark", motion: "system" };

export function parsePreferences(raw: string | null): Preferences {
  try {
    const value = raw ? JSON.parse(raw) as Partial<Preferences> : {};
    return {
      theme: value.theme === "light" || value.theme === "system" ? value.theme : "dark",
      motion: value.motion === "reduced" ? "reduced" : "system",
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function readPreferences(): Preferences {
  try { return parsePreferences(window.localStorage.getItem(PREFERENCES_KEY)); } catch { return DEFAULT_PREFERENCES; }
}

export function applyPreferences(preferences: Preferences, root: HTMLElement = document.documentElement) {
  root.dataset.theme = preferences.theme;
  root.dataset.motion = preferences.motion;
}

export function savePreferences(preferences: Preferences): boolean {
  applyPreferences(preferences);
  try {
    window.localStorage.setItem(PREFERENCES_KEY, JSON.stringify(preferences));
    return true;
  } catch {
    return false;
  }
}

// Runs before first paint (inline in the root layout) to avoid a theme flash.
export const PREFERENCES_BOOT_SCRIPT = `(function(){var t="dark",m="system";try{var p=JSON.parse(localStorage.getItem(${JSON.stringify(PREFERENCES_KEY)})||"{}");if(p.theme==="light"||p.theme==="system")t=p.theme;if(p.motion==="reduced")m="reduced"}catch(e){}var r=document.documentElement;r.dataset.theme=t;r.dataset.motion=m})();`;
