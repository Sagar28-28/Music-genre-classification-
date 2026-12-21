import { useState, type ReactNode } from 'react';
import { NavLink, Link, useLocation } from 'react-router-dom';
import {
  Home,
  AudioWaveform,
  Compass,
  BarChart3,
  Cpu,
  History,
  Info,
  Settings,
  Menu,
  X,
  Sun,
  Moon,
} from 'lucide-react';
import { SonicLogo } from './SonicLogo';
import { usePreferences } from '../hooks/usePreferences';
import { MEDIA_ASSETS } from '../data/genreVisuals';
import type { HealthResponse } from '../types/sonic';

interface AppShellProps {
  children: ReactNode;
  health: HealthResponse | null;
}

const NAV_ITEMS = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/analyze', label: 'Music Analyzer', icon: AudioWaveform },
  { to: '/genres', label: 'Genre Explorer', icon: Compass },
  { to: '/insights', label: 'AI Insights', icon: BarChart3 },
  { to: '/model', label: 'Model Performance', icon: Cpu },
  { to: '/history', label: 'Analysis History', icon: History },
  { to: '/about', label: 'About', icon: Info },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function AppShell({ children, health }: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { preferences, updatePreferences } = usePreferences();
  const location = useLocation();

  const currentItem = NAV_ITEMS.find((item) =>
    item.end ? location.pathname === item.to : location.pathname.startsWith(item.to),
  );

  const modelConnected = Boolean(health?.model_connected);
  const apiReachable = Boolean(health);

  const toggleTheme = () => {
    updatePreferences({ theme: preferences.theme === 'dark' ? 'light' : 'dark' });
  };

  const renderSidebarContent = (onNavigate?: () => void) => (
    <div className="flex flex-col h-full bg-[var(--bg-secondary)] border-r border-[var(--border-subtle)]">
      <div className="h-16 px-5 flex items-center justify-between border-b border-[var(--border-subtle)] shrink-0">
        <Link to="/" onClick={onNavigate} className="focus-visible:outline-none">
          <SonicLogo />
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Primary navigation">
        {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-strong)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-card)]/60 border border-transparent'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-[var(--accent-primary)]' : 'text-[var(--text-muted)]'
                  }`}
                />
                <span>{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="p-4 border-t border-[var(--border-subtle)] space-y-3 shrink-0">
        {/* Accurate real backend/model status from GET /api/health */}
        <div className="rounded-xl px-3.5 py-2.5 bg-[var(--bg-card)] border border-[var(--border-subtle)]">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--text-primary)]">
            <span>ML Backend</span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className={`w-2 h-2 rounded-full ${
                  modelConnected
                    ? 'bg-emerald-400'
                    : apiReachable
                      ? 'bg-amber-400'
                      : 'bg-rose-400'
                }`}
                aria-hidden="true"
              />
              <span className={modelConnected ? 'text-emerald-400' : apiReachable ? 'text-amber-400' : 'text-rose-400'}>
                {modelConnected ? 'Connected' : apiReachable ? 'Model Idle' : 'Offline'}
              </span>
            </span>
          </div>
          <p className="mt-1 text-[11px] text-[var(--text-muted)] leading-snug">
            {modelConnected
              ? 'CNN loaded for live inference'
              : apiReachable
                ? 'API ready · awaiting CNN backend'
                : 'Backend service unreachable'}
          </p>
        </div>

        <div className="flex items-center gap-3 px-1">
          <img
            src={MEDIA_ASSETS.avatarResearcher}
            alt="Workspace profile avatar"
            referrerPolicy="no-referrer"
            className="w-9 h-9 rounded-full object-cover border border-[var(--border-subtle)] shrink-0"
          />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-[var(--text-primary)] truncate">Audio Lab</p>
            <p className="text-xs text-[var(--text-muted)] truncate">Local workspace</p>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            className="p-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-card)] transition-colors cursor-pointer"
            aria-label={`Switch to ${preferences.theme === 'dark' ? 'light' : 'dark'} theme`}
            title={`Switch to ${preferences.theme === 'dark' ? 'light' : 'dark'} theme`}
          >
            {preferences.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[var(--bg-primary)] text-[var(--text-primary)]">
      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10 shadow-2xl">
            {renderSidebarContent(() => setMobileOpen(false))}
          </div>
        </div>
      )}

      {/* Main viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-14 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 bg-[var(--bg-primary)]/85 backdrop-blur-md border-b border-[var(--border-subtle)] lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="p-2 -ml-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            aria-label="Open navigation menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <Link to="/">
            <SonicLogo size="sm" />
          </Link>
          <button
            type="button"
            onClick={toggleTheme}
            className="p-2 -mr-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            aria-label={`Switch to ${preferences.theme === 'dark' ? 'light' : 'dark'} theme`}
          >
            {preferences.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </header>

        <header className="hidden lg:flex h-16 px-8 items-center justify-between gap-8 border-b border-[var(--border-subtle)] bg-[var(--bg-primary)]/80 backdrop-blur-md sticky top-0 z-20">
          <div className="text-sm text-[var(--text-secondary)] whitespace-nowrap shrink-0">
            <span>Workspace</span>
            <span className="mx-2 text-[var(--text-muted)]">/</span>
            <span className="text-[var(--text-primary)] font-medium">{currentItem?.label ?? 'SONIC AI'}</span>
          </div>
          <div className="flex items-center gap-4 shrink-0">
            <Link
              to="/analyze"
              className="px-4 py-2 rounded-lg text-xs font-semibold text-white sonic-gradient-bg hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
            >
              Analyze Audio
            </Link>
          </div>
        </header>

        <main className="flex-1 min-w-0">{children}</main>
      </div>
    </div>
  );
}
