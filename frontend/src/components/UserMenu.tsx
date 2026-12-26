import { Check, Monitor, Moon, Sun, type LucideIcon } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { useAuth } from "../auth/AuthProvider";
import { initials } from "../lib/initials";
import { applyTheme, readTheme, saveTheme, type Theme } from "../lib/theme";
import "./userMenu.css";

const CHOICES: { value: Theme; label: string; Icon: LucideIcon }[] = [
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
  { value: "system", label: "System", Icon: Monitor },
];

const ITEMS = '[role="menuitemradio"], [role="menuitem"]';

/** Where an arrow key, Home or End goes, from the item that has focus (-1 when none has). */
function nextIndex(key: string, current: number, count: number): number | undefined {
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  if (key === "ArrowDown") return (current + 1) % count;
  if (key === "ArrowUp") return current < 0 ? count - 1 : (current - 1 + count) % count;
  return undefined;
}

/** The person's initials in the top bar. It opens their name, email, the theme choice and "Sign out" (FR41). */
export function UserMenu() {
  const { user, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState(readTheme);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const themeId = useId();
  const name = user.name?.trim() || user.email;

  // A saved System starts following the device from here on. Nothing stops it when the menu goes.
  useEffect(() => {
    applyTheme(readTheme());
  }, []);

  useEffect(() => {
    if (!open) return;
    const items = () => Array.from(root.current?.querySelectorAll<HTMLElement>(ITEMS) ?? []);
    items()
      .find((item) => item.getAttribute("aria-checked") === "true")
      ?.focus();

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        button.current?.focus();
        return;
      }
      if (event.key === "Tab") return setOpen(false);
      const all = items();
      const target = nextIndex(event.key, all.indexOf(document.activeElement as HTMLElement), all.length);
      if (target === undefined) return;
      event.preventDefault();
      all[target]?.focus();
    }
    function onPointer(event: MouseEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onPointer);
    };
  }, [open]);

  function choose(choice: Theme) {
    applyTheme(choice);
    saveTheme(choice);
    setTheme(choice);
    setOpen(false);
    button.current?.focus();
  }

  return (
    <div className="user-menu" ref={root}>
      <button
        ref={button}
        type="button"
        className="user-menu-button"
        aria-label={name}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((value) => !value)}
      >
        {initials(user.name, user.email)}
      </button>
      {open && (
        <div className="user-menu-panel">
          <div className="user-menu-who">
            <div className="user-menu-name">{name}</div>
            {user.name?.trim() && <div className="user-menu-email">{user.email}</div>}
          </div>
          <div id={menuId} role="menu" aria-label="Account">
            <div role="group" aria-labelledby={themeId}>
              <div id={themeId} className="user-menu-heading">
                Theme
              </div>
              {CHOICES.map(({ value, label, Icon }) => (
                <button
                  key={value}
                  type="button"
                  role="menuitemradio"
                  aria-checked={theme === value}
                  tabIndex={-1}
                  className="user-menu-item"
                  onClick={() => choose(value)}
                >
                  <Icon size={18} aria-hidden="true" />
                  {label}
                  {theme === value && <Check size={18} aria-hidden="true" className="user-menu-check" />}
                </button>
              ))}
            </div>
            <div role="separator" className="user-menu-divider" />
            <button
              type="button"
              role="menuitem"
              tabIndex={-1}
              className="user-menu-item"
              onClick={() => void signOut()}
            >
              Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
