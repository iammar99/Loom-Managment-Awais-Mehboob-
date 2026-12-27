import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase.js";

// Desktop sidebar behaviour: "push" or "overlay"
const SIDEBAR_BEHAVIOR = "push";

const navItems = [
  {
    to: "/owner-production",
    label: "Production Records",
    icon: "M4 19V5M4 19h16M8 16v-5M12 16V8M16 16v-3",
  },
  {
    to: "/owner-looms",
    label: "Loom Management",
    icon: "M3 3h18v18H3zM3 9h18M3 15h18M9 3v18M15 3v18",
  },
  {
    to: "/owner-workers",
    label: "Worker Management",
    icon: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75",
  },
  {
    to: "/owner-settings",
    label: "Settings",
    icon: "M4 6h10M18 6h2M16 4v4M4 12h2M10 12h10M8 10v4M4 18h10M18 18h2M16 16v4",
  },
];

const itemClass =
  "flex h-14 w-full items-center gap-4 overflow-hidden whitespace-nowrap rounded-xl px-4 text-lg font-semibold text-white transition focus:outline-none focus-visible:ring-4 focus-visible:ring-accent";

function Icon({ path }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-6 w-6 shrink-0"
    >
      <path d={path} />
    </svg>
  );
}

export default function OwnerLayout() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const pushContent = SIDEBAR_BEHAVIOR === "push" && expanded;
  const labelClass = `md:transition-opacity md:duration-200 ${expanded ? "md:opacity-100" : "md:opacity-0"}`;

  async function handleLogout() {
    setLoading(true);
    setError("");
    try {
      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) throw signOutError;
      navigate("/owner-login", { replace: true });
    } catch {
      setError("Could not log out. Please try again.");
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <button
        type="button"
        onClick={() => setMobileOpen(!mobileOpen)}
        aria-label="Toggle sidebar"
        aria-expanded={mobileOpen}
        className="fixed left-4 top-4 z-50 rounded-lg bg-primary-dark p-3 text-white shadow-lg md:hidden"
      >
        {mobileOpen ? "✕" : "☰"}
      </button>

      {mobileOpen && (
        <button
          type="button"
          aria-label="Close sidebar"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-30 bg-black/40 md:hidden"
        />
      )}

      <aside
        onMouseEnter={() => setExpanded(true)}
        onMouseLeave={() => setExpanded(false)}
        className={`fixed inset-y-0 left-0 z-40 flex w-80 max-w-[85vw] flex-col overflow-y-auto overflow-x-hidden bg-primary-dark p-4 transition-all duration-300 ease-in-out md:max-w-none md:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        } ${expanded ? "md:w-80 md:p-4" : "md:w-20 md:p-3"}`}
      >
        <NavLink
          to="/"
          onClick={() => setMobileOpen(false)}
          aria-label="Loom Management home"
          className="mb-8 mt-16 flex h-12 shrink-0 items-center gap-3 overflow-hidden whitespace-nowrap rounded-xl focus:outline-none focus-visible:ring-4 focus-visible:ring-accent md:mt-0"
        >
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-accent text-primary-dark md:h-10 md:w-10 md:ml-2">
            L
          </span>
          <span className={`text-xl font-bold text-white ${labelClass}`}>
            Loom Management
          </span>
        </NavLink>

        <nav
          aria-label="Owner menu"
          className="flex min-h-0 flex-1 flex-col pt-4"
        >
          {/* Navigation items at the top */}
          <div className="space-y-3">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `${itemClass} ${
                    isActive
                      ? "bg-primary ring-2 ring-inset ring-accent"
                      : "hover:bg-primary"
                  }`
                }
              >
                <Icon path={item.icon} />
                <span className={labelClass}>{item.label}</span>
              </NavLink>
            ))}
          </div>

          {/* Logout stays at the bottom */}
          <div className="mt-auto space-y-3">
            <div className="border-t border-primary" />

            <button
              type="button"
              onClick={handleLogout}
              disabled={loading}
              className={`${itemClass} bg-red-600 hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60`}
            >
              <Icon path="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
              <span className={labelClass}>{loading ? "Wait…" : "Logout"}</span>
            </button>

            {error && (
              <p
                role="alert"
                className="rounded-xl bg-surface p-2 text-sm font-semibold text-error"
              >
                {error}
              </p>
            )}
          </div>
        </nav>
      </aside>

      <main
        className={`min-h-screen p-4 pt-20 transition-all duration-300 ease-in-out md:p-8 ${
          pushContent ? "md:ml-80" : "md:ml-20"
        }`}
      >
        <Outlet />
      </main>
    </div>
  );
}
