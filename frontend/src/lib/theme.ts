export type Theme = "light" | "dark";

/** Also written in the script in index.html, which runs before any module loads (S33). */
export const THEME_KEY = "accountable-theme";

/** The saved choice. Light unless it's exactly "dark", or if the browser refuses localStorage. */
export function readTheme(): Theme {
  try {
    return localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";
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

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
}
