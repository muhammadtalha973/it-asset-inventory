/**
 * Layout - sidebar + top bar around every logged-in page.
 * On small screens the sidebar becomes a slide-in drawer.
 */
import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Icon from './Icon';
import { Avatar } from './ui';

const NAV = [
  { to: '/', label: 'Dashboard', icon: 'dashboard', end: true },
  { to: '/assets', label: 'Assets', icon: 'assets' },
  { to: '/employees', label: 'Employees', icon: 'users' },
  { to: '/reports', label: 'Reports', icon: 'reports' },
];

function Brand() {
  return (
    <div className="flex items-center gap-3 px-5 pt-6 pb-5">
      <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-brand-400 to-brand-700 text-white shadow-lg shadow-brand-900/40">
        <Icon name="assets" className="h-5 w-5" />
      </div>
      <div className="leading-tight">
        <p className="text-[15px] font-semibold text-white">IT Asset Inventory</p>
        <p className="text-xs text-slate-400">IT Directorate</p>
      </div>
    </div>
  );
}

function SidebarContent({ onNavigate }) {
  const { user, logout } = useAuth();
  const username = user?.username || 'admin';
  return (
    <div className="flex h-full flex-col bg-gradient-to-b from-slate-900 to-slate-950">
      <Brand />
      <p className="px-6 pt-2 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Menu</p>
      <nav className="flex-1 space-y-1 px-3" aria-label="Main">
        {NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onNavigate}
            className={({ isActive }) =>
              `group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                isActive
                  ? 'bg-white/10 text-white shadow-inner shadow-white/5'
                  : 'text-slate-400 hover:bg-white/5 hover:text-white'
              }`
            }
          >
            {({ isActive }) => (
              <>
                {/* Accent bar on the active item */}
                <span
                  className={`absolute top-2 bottom-2 left-0 w-1 rounded-r-full bg-brand-400 transition-opacity ${isActive ? 'opacity-100' : 'opacity-0'}`}
                  aria-hidden="true"
                />
                <Icon name={item.icon} className={`h-5 w-5 ${isActive ? 'text-brand-400' : 'text-slate-500 group-hover:text-slate-300'}`} />
                {item.label}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="m-3 rounded-xl bg-white/5 p-3 ring-1 ring-white/10">
        <div className="flex items-center gap-3">
          <Avatar name={username} size="md" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-white">{username}</p>
            <p className="text-xs text-slate-400">Administrator</p>
          </div>
          <button
            onClick={logout}
            className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
            aria-label="Log out"
            title="Log out"
          >
            <Icon name="logout" className="h-[18px] w-[18px]" />
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Layout() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const location = useLocation();

  // Close the mobile drawer whenever the page changes
  useEffect(() => setDrawerOpen(false), [location.pathname]);

  return (
    <div className="min-h-screen">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 hidden w-64 lg:block">
        <SidebarContent />
      </aside>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={() => setDrawerOpen(false)} aria-hidden="true" />
          <aside className="absolute inset-y-0 left-0 w-72 shadow-2xl">
            <SidebarContent onNavigate={() => setDrawerOpen(false)} />
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur lg:hidden">
          <button onClick={() => setDrawerOpen(true)} className="btn-ghost" aria-label="Open menu">
            <Icon name="menu" className="h-6 w-6" />
          </button>
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-brand-400 to-brand-700 text-white">
            <Icon name="assets" className="h-4 w-4" />
          </div>
          <span className="font-semibold text-slate-900">IT Asset Inventory</span>
        </header>

        {/* key: re-run the entrance animation on each page */}
        <main key={location.pathname} className="mx-auto max-w-7xl animate-fade-up px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
