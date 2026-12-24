import { Moon, Sun } from "lucide-react";
import { useState } from "react";
import { applyTheme, readTheme, saveTheme } from "../lib/theme";

/** Labelled with the mode it switches to (S31). */
export function ThemeToggle() {
  const [theme, setTheme] = useState(readTheme);
  const next = theme === "dark" ? "light" : "dark";
  const Icon = next === "dark" ? Moon : Sun;

  function toggle() {
    applyTheme(next);
    saveTheme(next);
    setTheme(next);
  }

  return (
    <button
      type="button"
      className="theme-toggle"
      aria-label={`Switch to ${next} mode, ${theme} mode is on`}
      onClick={toggle}
    >
      <Icon size={22} strokeWidth={2} aria-hidden="true" />
      {next === "dark" ? "Dark" : "Light"}
    </button>
  );
}
