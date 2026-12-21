import type {
  AnalysisHistoryItem,
  DatasetSummary,
  GenreInfo,
  HealthResponse,
  ModelInfoResponse,
  ModelMetricsResponse,
  PredictionErrorResponse,
  PredictionResult,
} from '../types/sonic';

async function parseJson<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errMessage =
      typeof (data as { error?: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `Request failed with status ${res.status}`;
    const err = new Error(errMessage) as Error & { status?: number; payload?: unknown };
    err.status = res.status;
    err.payload = data;
    throw err;
  }
  return data as T;
}

export const sonicApi = {
  async getHealth(signal?: AbortSignal): Promise<HealthResponse> {
    const res = await fetch('/api/health', { signal });
    return parseJson<HealthResponse>(res);
  },

  async getModelInfo(signal?: AbortSignal): Promise<ModelInfoResponse> {
    const res = await fetch('/api/model/info', { signal });
    return parseJson<ModelInfoResponse>(res);
  },

  async getModelMetrics(signal?: AbortSignal): Promise<ModelMetricsResponse> {
    const res = await fetch('/api/model/metrics', { signal });
    return parseJson<ModelMetricsResponse>(res);
  },

  async getGenres(signal?: AbortSignal): Promise<{ dataset: DatasetSummary; genres: GenreInfo[] }> {
    const res = await fetch('/api/genres', { signal });
    return parseJson<{ dataset: DatasetSummary; genres: GenreInfo[] }>(res);
  },

  async predictAudio(
    file: File,
    durationSeconds: number | null,
    signal?: AbortSignal,
  ): Promise<PredictionResult | PredictionErrorResponse> {
    const form = new FormData();
    form.append('file', file);
    if (durationSeconds && Number.isFinite(durationSeconds)) {
      form.append('duration_seconds', durationSeconds.toFixed(2));
    }

    const res = await fetch('/api/predict', {
      method: 'POST',
      body: form,
      signal,
    });
    const payload = (await res.json().catch(() => null)) as
      | PredictionResult
      | PredictionErrorResponse
      | null;

    if (!payload) {
      return {
        success: false,
        connected: false,
        error: 'Unable to parse response from the analysis backend.',
      };
    }
    return payload;
  },

  async getHistory(
    params?: { genre?: string; search?: string; sort?: 'asc' | 'desc' },
    signal?: AbortSignal,
  ): Promise<{ total: number; items: AnalysisHistoryItem[] }> {
    const query = new URLSearchParams();
    if (params?.genre && params.genre !== 'all') query.set('genre', params.genre);
    if (params?.search) query.set('search', params.search);
    if (params?.sort) query.set('sort', params.sort);
    const suffix = query.toString() ? `?${query.toString()}` : '';
    const res = await fetch(`/api/history${suffix}`, { signal });
    return parseJson<{ total: number; items: AnalysisHistoryItem[] }>(res);
  },

  async getHistoryItem(id: string, signal?: AbortSignal): Promise<AnalysisHistoryItem> {
    const res = await fetch(`/api/history/${encodeURIComponent(id)}`, { signal });
    return parseJson<AnalysisHistoryItem>(res);
  },

  async deleteHistoryItem(id: string): Promise<{ success: boolean; deleted_id: string }> {
    const res = await fetch(`/api/history/${encodeURIComponent(id)}`, { method: 'DELETE' });
    return parseJson<{ success: boolean; deleted_id: string }>(res);
  },

  async clearHistory(): Promise<{ success: boolean; deleted_count: number }> {
    const res = await fetch('/api/history', { method: 'DELETE' });
    return parseJson<{ success: boolean; deleted_count: number }>(res);
  },
};
