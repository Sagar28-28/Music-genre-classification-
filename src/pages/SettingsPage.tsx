import { useState } from 'react';
import { RefreshCw, Trash2, Check } from 'lucide-react';
import { usePreferences } from '../hooks/usePreferences';
import { useToast } from '../components/Toast';
import type { HealthResponse } from '../types/sonic';

interface SettingsPageProps {
  health: HealthResponse | null;
  onRefreshHealth: () => Promise<void>;
}

const ACCENTS = [
  { id: 'violet' as const, label: 'Violet & Cyan', swatch: 'linear-gradient(135deg, #9B7BFF, #39D5FF)' },
  { id: 'ocean' as const, label: 'Indigo & Sky', swatch: 'linear-gradient(135deg, #4E8DFF, #22D3EE)' },
  { id: 'emerald' as const, label: 'Emerald & Azure', swatch: 'linear-gradient(135deg, #34D399, #38BDF8)' },
  { id: 'amber' as const, label: 'Amber & Rose', swatch: 'linear-gradient(135deg, #F59E0B, #F472B6)' },
];

export function SettingsPage({ health, onRefreshHealth }: SettingsPageProps) {
  const { preferences, updatePreferences, clearLocalData } = usePreferences();
  const { notify } = useToast();
  const [refreshing, setRefreshing] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefreshHealth();
      notify('Backend connection status refreshed.', 'info');
    } finally {
      setRefreshing(false);
    }
  };

  const handleClearLocal = () => {
    clearLocalData();
    setConfirmClear(false);
    notify('Local UI preferences cleared and reset to defaults.', 'success');
  };

  return (
    <div className="max-w-4xl mx-auto px-6 sm:px-8 lg:px-10 py-10 space-y-8">
      <div className="border-b border-[var(--border-subtle)] pb-6">
        <p className="text-xs font-medium text-[var(--accent-secondary)] mb-2">Preferences</p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--text-primary)]">
          Settings
        </h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          Customize workspace appearance, audio inspection defaults, and inspect backend connectivity. Preferences persist locally in your browser.
        </p>
      </div>

      {/* Appearance */}
      <section className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-6 space-y-6">
        <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">Appearance</h2>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-[var(--text-primary)]">Theme Mode</p>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">Choose between obsidian dark and crisp light interface surfaces.</p>
          </div>
          <div className="inline-flex p-1 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] self-start">
            {(['dark', 'light'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => updatePreferences({ theme: mode })}
                className={`px-4 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  preferences.theme === mode
                    ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-sm'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        <div className="pt-5 border-t border-[var(--border-subtle)] space-y-3">
          <div>
            <p className="text-sm font-medium text-[var(--text-primary)]">Accent Palette</p>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">Applied consistently across primary actions, charts, and spectrograms.</p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {ACCENTS.map((accent) => {
              const active = preferences.accent === accent.id;
              return (
                <button
                  key={accent.id}
                  type="button"
                  onClick={() => updatePreferences({ accent: accent.id })}
                  className={`flex items-center gap-2.5 p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--bg-elevated)] border-[var(--accent-primary)] text-[var(--text-primary)]'
                      : 'bg-[var(--bg-secondary)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <span
                    className="w-5 h-5 rounded-full shrink-0 flex items-center justify-center"
                    style={{ background: accent.swatch }}
                  >
                    {active && <Check className="w-3 h-3 text-white" />}
                  </span>
                  <span className="text-xs font-medium truncate">{accent.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-5 border-t border-[var(--border-subtle)] flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-[var(--text-primary)]">Interface Animations</p>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">Toggle subtle motion transitions and ambient hero waveform movement.</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={preferences.animationsEnabled}
            onClick={() => updatePreferences({ animationsEnabled: !preferences.animationsEnabled })}
            className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer shrink-0 ${
              preferences.animationsEnabled ? 'bg-[var(--accent-primary)]' : 'bg-[var(--bg-secondary)] border border-[var(--border-strong)]'
            }`}
          >
            <span
              className={`block w-4 h-4 rounded-full bg-white shadow transform transition-transform absolute top-1 ${
                preferences.animationsEnabled ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>
      </section>

      {/* Audio Upload Preferences */}
      <section className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-6 space-y-6">
        <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">Audio Analysis Defaults</h2>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-[var(--text-primary)]">Default Spectrogram Color Scale</p>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">Color mapping applied when rendering uploaded Mel-spectrograms.</p>
          </div>
          <div className="inline-flex p-1 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] self-start">
            {([
              ['sonic', 'Sonic'],
              ['inferno', 'Inferno'],
              ['cyan', 'Cyan'],
            ] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => updatePreferences({ defaultSpectrogramScale: value })}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  preferences.defaultSpectrogramScale === value
                    ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-sm'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="pt-5 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-[var(--text-primary)]">Client Upload Warning Limit (MB)</p>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Server currently enforces a maximum of {health?.max_upload_mb ?? 25} MB per upload.
            </p>
          </div>
          <input
            type="number"
            min={1}
            max={health?.max_upload_mb ?? 25}
            value={preferences.maxUploadPreferenceMb}
            onChange={(e) => {
              const num = Math.max(1, Math.min(health?.max_upload_mb ?? 25, Number(e.target.value) || 25));
              updatePreferences({ maxUploadPreferenceMb: num });
            }}
            className="w-24 px-3 py-2 rounded-lg text-sm font-mono tabular-nums bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
          />
        </div>

        <div className="pt-5 border-t border-[var(--border-subtle)] flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-[var(--text-primary)]">Auto-Play Audio Preview</p>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">Automatically start playback immediately after uploading a track.</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={preferences.autoPlayPreview}
            onClick={() => updatePreferences({ autoPlayPreview: !preferences.autoPlayPreview })}
            className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer shrink-0 ${
              preferences.autoPlayPreview ? 'bg-[var(--accent-primary)]' : 'bg-[var(--bg-secondary)] border border-[var(--border-strong)]'
            }`}
          >
            <span
              className={`block w-4 h-4 rounded-full bg-white shadow transform transition-transform absolute top-1 ${
                preferences.autoPlayPreview ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>
      </section>

      {/* Backend Connection Status */}
      <section className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">Backend & Model Status</h2>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh Status
          </button>
        </div>

        <dl className="divide-y divide-[var(--border-subtle)] text-sm">
          <div className="py-3 flex justify-between gap-4">
            <dt className="text-[var(--text-secondary)]">API Service</dt>
            <dd className={health ? 'text-emerald-400 font-medium' : 'text-rose-400 font-medium'}>
              {health ? 'Reachable' : 'Unreachable'}
            </dd>
          </div>
          <div className="py-3 flex justify-between gap-4">
            <dt className="text-[var(--text-secondary)]">SQLite Database</dt>
            <dd className={health?.database_ready ? 'text-emerald-400 font-medium' : 'text-[var(--text-muted)]'}>
              {health?.database_ready ? 'Ready' : 'Unavailable'}
            </dd>
          </div>
          <div className="py-3 flex justify-between gap-4">
            <dt className="text-[var(--text-secondary)]">CNN Model Artifact</dt>
            <dd className="font-mono text-xs text-[var(--text-primary)]">
              {health?.model_file_present ? 'Present on disk' : `Not found (${health?.expected_model_path ?? 'models/music_genre_cnn.keras'})`}
            </dd>
          </div>
          <div className="py-3 flex justify-between gap-4">
            <dt className="text-[var(--text-secondary)]">FastAPI Inference Backend</dt>
            <dd className={health?.model_connected ? 'text-emerald-400 font-medium' : 'text-amber-400 font-medium'}>
              {health?.model_connected ? 'Connected & Loaded' : 'Not connected'}
            </dd>
          </div>
        </dl>
      </section>

      {/* Local Data & App Info */}
      <section className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">Clear Local Preferences</h2>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Resets theme, accent palette, and upload defaults stored in browser storage. Does not delete SQLite history.
          </p>
        </div>
        {confirmClear ? (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleClearLocal}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-rose-600 text-white hover:bg-rose-500 cursor-pointer"
            >
              Confirm Reset
            </button>
            <button
              type="button"
              onClick={() => setConfirmClear(false)}
              className="px-3 py-2 rounded-lg text-xs font-medium bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] cursor-pointer"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-rose-400 hover:border-rose-400/50 transition-colors cursor-pointer shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear Local Data
          </button>
        )}
      </section>
    </div>
  );
}
