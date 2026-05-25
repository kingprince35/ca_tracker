import { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { ChatAssistant } from "@/components/assistant/ChatAssistant";

const NAV_ITEMS = [
  { path: "/superadmin", label: "All Firms", superAdminOnly: true },
  { path: "/dashboard", label: "Dashboard", adminOnly: false },
  { path: "/clients", label: "Clients", adminOnly: false, hideForClient: true },
  { path: "/compliance", label: "Compliance", adminOnly: false },
  { path: "/tasks", label: "Tasks", clientOnly: false, hideForClient: true },
  { path: "/queries", label: "Queries", adminOnly: false },
  { path: "/documents", label: "Documents", adminOnly: false },
  { path: "/team", label: "Team Members", adminOnly: true },
  { path: "/audit", label: "Activity Log", adminOnly: true },
];

function ChevronIcon({ direction = "right" }: { direction?: "left" | "right" }) {
  return (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
        d={direction === "right" ? "M9 5l7 7-7 7" : "M15 19l-7-7 7-7"} />
    </svg>
  );
}

export function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, logout, isAdmin, isClient } = useAuth();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const visibleItems = NAV_ITEMS.filter((item) => {
    if (item.superAdminOnly && user?.role !== "super_admin") return false;
    if (item.adminOnly && !isAdmin) return false;
    if (item.hideForClient && isClient) return false;
    return true;
  });

  const initials = user?.name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase() || "??";

  return (
    <div className="flex min-h-screen bg-gray-50">
      {/* Sidebar */}
      <aside className={`${collapsed ? "w-14" : "w-52"} flex-shrink-0 bg-white border-r border-gray-200 flex flex-col sticky top-0 h-screen transition-all duration-200`}>
        {/* Logo */}
        <div className={`flex items-center justify-between px-3 py-4 border-b border-gray-100 ${collapsed ? "justify-center" : ""}`}>
          {!collapsed && (
            <div>
              <div className="text-sm font-semibold text-brand-500">CA Tracker</div>
              <div className="text-xs text-gray-400 truncate">{user?.role?.replace("_", " ")}</div>
            </div>
          )}
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="p-1 rounded hover:bg-gray-100 text-gray-400 cursor-pointer bg-transparent border-none"
          >
            <ChevronIcon direction={collapsed ? "right" : "left"} />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 py-2 overflow-y-auto">
          {visibleItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 text-sm transition-colors border-l-2 ${
                  isActive
                    ? "bg-brand-50 text-brand-500 border-brand-500 font-medium"
                    : "text-gray-500 border-transparent hover:bg-gray-50 hover:text-gray-800"
                } ${collapsed ? "justify-center" : ""}`
              }
              title={collapsed ? item.label : undefined}
            >
              <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${collapsed ? "hidden" : "bg-current opacity-50"}`} />
              {!collapsed && item.label}
            </NavLink>
          ))}
        </nav>

        {/* User section */}
        <div className={`border-t border-gray-100 p-3 ${collapsed ? "flex justify-center" : ""}`}>
          {!collapsed ? (
            <div>
              <div className="flex items-center gap-2 mb-2">
                <div className="w-7 h-7 rounded-full bg-brand-50 text-brand-500 flex items-center justify-center text-xs font-medium flex-shrink-0">
                  {initials}
                </div>
                <div className="overflow-hidden">
                  <div className="text-xs font-medium text-gray-800 truncate">{user?.name}</div>
                  <div className="text-xs text-gray-400">{user?.role?.replace("_", " ")}</div>
                </div>
              </div>
              <button
                onClick={handleLogout}
                className="text-xs text-red-500 hover:text-red-700 cursor-pointer bg-transparent border-none p-0"
              >
                Sign out
              </button>
            </div>
          ) : (
            <button onClick={handleLogout} className="text-xs text-red-400 cursor-pointer bg-transparent border-none" title="Sign out">
              x
            </button>
          )}
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 p-6 overflow-y-auto min-w-0">
        {children}
      </main>

      <ChatAssistant />
    </div>
  );
}
