/** What the person picked. System follows the device's light or dark setting. */
export type Theme = "light" | "dark" | "system";

/** What is on screen. */
export type ResolvedTheme = "light" | "dark";

/** Also written in the script in index.html, which runs before any module loads (S33). */
export const THEME_KEY = "accountable-theme";

const DEVICE_DARK = "(prefers-color-scheme: dark)";

/** The saved choice. Light unless it's exactly "dark" or "system", or if the browser refuses localStorage. */
export function readTheme(): Theme {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === "dark" || saved === "system" ? saved : "light";
  } catch {
    return "light";
  }
}

export function saveTheme(theme: Theme) {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // The choice still applies to the open page. It just won't be remembered.
  }
}

/** The device's setting, or light where the browser can't tell. */
function deviceTheme(): ResolvedTheme {
  return typeof window.matchMedia === "function" && window.matchMedia(DEVICE_DARK).matches ? "dark" : "light";
}

export function resolveTheme(theme: Theme): ResolvedTheme {
  return theme === "system" ? deviceTheme() : theme;
}

let stopFollowing: (() => void) | undefined;

function mark(resolved: ResolvedTheme) {
  document.documentElement.dataset.theme = resolved;
}

/**
 * Puts the theme on the page. While System is chosen the page keeps following the device,
 * and the next call, with any choice, stops that.
 */
export function applyTheme(theme: Theme) {
  stopFollowing?.();
  stopFollowing = undefined;
  mark(resolveTheme(theme));
  if (theme !== "system" || typeof window.matchMedia !== "function") return;

  const query = window.matchMedia(DEVICE_DARK);
  const onChange = (event: { matches: boolean }) => mark(event.matches ? "dark" : "light");
  query.addEventListener("change", onChange);
  stopFollowing = () => query.removeEventListener("change", onChange);
}
