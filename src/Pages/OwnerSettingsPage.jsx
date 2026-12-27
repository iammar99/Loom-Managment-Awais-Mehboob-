
import { useNavigate } from "react-router-dom";

const sections = [
  {
    title: "Employee Management",
    description: "Manage your workers and their details.",
    path: null,
    icon: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75",
  },
  {
    title: "Loom Management",
    description: "Manage the looms in your factory.",
    path: "/owner-dashboard",
    icon: "M3 3h18v18H3zM3 9h18M3 15h18M9 3v18M15 3v18",
  },
  {
    title: "Account Settings",
    description: "Manage your owner account.",
    path: null,
    icon: "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8",
  },
];

export default function OwnerSettingsPage() {
  const navigate = useNavigate();

  return (
    <div className="max-w-5xl">
      <h1 className="text-3xl font-bold text-content sm:text-4xl">
        Settings
      </h1>

      <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {sections.map((section) => (
          <button
            key={section.title}
            type="button"
            onClick={() => {
              if (section.path) {
                navigate(section.path);
              }
            }}
            disabled={!section.path}
            className="rounded-2xl border border-line bg-surface p-6 text-left shadow-sm transition hover:-translate-y-1 hover:border-primary hover:shadow-md disabled:cursor-default disabled:hover:translate-y-0 disabled:hover:border-line disabled:hover:shadow-sm"
          >
            <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-8 w-8"
              >
                <path d={section.icon} />
              </svg>
            </div>

            <h2 className="mt-5 text-xl font-bold text-content">
              {section.title}
            </h2>

            <p className="mt-2 text-lg text-content-muted">
              {section.description}
            </p>
          </button>
        ))}
      </div>
    </div>
  );
}
