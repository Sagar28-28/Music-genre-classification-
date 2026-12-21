import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { AppPreferences } from '../types/sonic';

const STORAGE_KEY = 'sonic_ai_preferences_v1';

const DEFAULT_PREFERENCES: AppPreferences = {
  theme: 'dark',
  accent: 'violet',
  animationsEnabled: true,
  autoPlayPreview: false,
  defaultSpectrogramScale: 'sonic',
  maxUploadPreferenceMb: 25,
};

interface PreferencesContextValue {
  preferences: AppPreferences;
  updatePreferences: (patch: Partial<AppPreferences>) => void;
  resetPreferences: () => void;
  clearLocalData: () => void;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

function readStoredPreferences(): AppPreferences {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<AppPreferences>;
    return {
      theme: parsed.theme === 'light' ? 'light' : 'dark',
      accent:
        parsed.accent === 'ocean' || parsed.accent === 'emerald' || parsed.accent === 'amber'
          ? parsed.accent
          : 'violet',
      animationsEnabled: parsed.animationsEnabled !== false,
      autoPlayPreview: parsed.autoPlayPreview === true,
      defaultSpectrogramScale:
        parsed.defaultSpectrogramScale === 'inferno' || parsed.defaultSpectrogramScale === 'cyan'
          ? parsed.defaultSpectrogramScale
          : 'sonic',
      maxUploadPreferenceMb:
        typeof parsed.maxUploadPreferenceMb === 'number' &&
        parsed.maxUploadPreferenceMb >= 1 &&
        parsed.maxUploadPreferenceMb <= 50
          ? parsed.maxUploadPreferenceMb
          : 25,
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState<AppPreferences>(() =>
    typeof window !== 'undefined' ? readStoredPreferences() : DEFAULT_PREFERENCES,
  );

  useEffect(() => {
    const root = document.documentElement;
    if (preferences.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.setAttribute('data-accent', preferences.accent);
    root.setAttribute('data-animations', preferences.animationsEnabled ? 'on' : 'off');
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
    } catch {
      // Ignore storage quota errors
    }
  }, [preferences]);

  const updatePreferences = (patch: Partial<AppPreferences>) => {
    setPreferences((prev) => ({ ...prev, ...patch }));
  };

  const resetPreferences = () => {
    setPreferences(DEFAULT_PREFERENCES);
  };

  const clearLocalData = () => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
    setPreferences(DEFAULT_PREFERENCES);
  };

  return (
    <PreferencesContext.Provider value={{ preferences, updatePreferences, resetPreferences, clearLocalData }}>
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences(): PreferencesContextValue {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    throw new Error('usePreferences must be used within PreferencesProvider');
  }
  return ctx;
}
