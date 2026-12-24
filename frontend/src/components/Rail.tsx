import { Building, CircleDollarSign, Kanban, LayoutDashboard, Users } from "lucide-react";
import { NavLink } from "react-router-dom";
import { ThemeToggle } from "./ThemeToggle";

const links = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/organizations", label: "Orgs", icon: Building, end: false },
  { to: "/contacts", label: "Contacts", icon: Users, end: false },
  { to: "/deals", label: "Deals", icon: CircleDollarSign, end: false },
  { to: "/pipeline", label: "Pipeline", icon: Kanban, end: false },
];

export function Rail() {
  return (
    <nav className="rail" aria-label="Main">
      <div className="rail-mark" title="Accountable">
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="var(--midnight)"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M4 18 10 8l4 6 6-9" />
        </svg>
      </div>
      {links.map(({ to, label, icon: Icon, end }) => (
        <NavLink key={to} to={to} end={end} className={({ isActive }) => (isActive ? "active" : undefined)}>
          <Icon size={22} strokeWidth={2} aria-hidden="true" />
          {label}
        </NavLink>
      ))}
      <ThemeToggle />
    </nav>
  );
}
