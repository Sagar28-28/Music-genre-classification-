import { useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { PreferencesProvider } from './hooks/usePreferences';
import { ToastProvider } from './components/Toast';
import { AppShell } from './components/AppShell';
import { HomePage } from './pages/HomePage';
import { MusicAnalyzerPage } from './pages/MusicAnalyzerPage';
import { GenreExplorerPage } from './pages/GenreExplorerPage';
import { AIInsightsPage } from './pages/AIInsightsPage';
import { ModelPerformancePage } from './pages/ModelPerformancePage';
import { AnalysisHistoryPage } from './pages/AnalysisHistoryPage';
import { AboutPage } from './pages/AboutPage';
import { SettingsPage } from './pages/SettingsPage';
import { sonicApi } from './services/api';
import type { DatasetSummary, GenreInfo, HealthResponse } from './types/sonic';

function SonicWorkspace() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [genres, setGenres] = useState<GenreInfo[]>([]);
  const [dataset, setDataset] = useState<DatasetSummary | null>(null);

  const refreshHealth = useCallback(async () => {
    try {
      const h = await sonicApi.getHealth();
      setHealth(h);
    } catch {
      setHealth(null);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    sonicApi
      .getHealth(controller.signal)
      .then((h) => setHealth(h))
      .catch(() => setHealth(null));

    sonicApi
      .getGenres(controller.signal)
      .then((res) => {
        setGenres(res.genres);
        setDataset(res.dataset);
      })
      .catch(() => {});

    return () => controller.abort();
  }, []);

  useEffect(() => {
    const onFocus = () => {
      void refreshHealth();
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [refreshHealth]);

  return (
    <AppShell health={health}>
      <Routes>
        <Route path="/" element={<HomePage genres={genres} dataset={dataset} health={health} />} />
        <Route path="/analyze" element={<MusicAnalyzerPage genres={genres} health={health} />} />
        <Route path="/genres" element={<GenreExplorerPage genres={genres} dataset={dataset} />} />
        <Route path="/insights" element={<AIInsightsPage genres={genres} />} />
        <Route path="/model" element={<ModelPerformancePage />} />
        <Route path="/history" element={<AnalysisHistoryPage genres={genres} />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/settings" element={<SettingsPage health={health} onRefreshHealth={refreshHealth} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppShell>
  );
}

export default function App() {
  return (
    <PreferencesProvider>
      <ToastProvider>
        <BrowserRouter>
          <SonicWorkspace />
        </BrowserRouter>
      </ToastProvider>
    </PreferencesProvider>
  );
}
