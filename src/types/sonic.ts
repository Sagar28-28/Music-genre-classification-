export interface GenreInfo {
  id: string;
  name: string;
  shortDescription: string;
  description: string;
  characteristics: string[];
  instruments: string[];
  mood: string;
  tempoRange: string;
  spectralProfile: string;
  originalCount: number;
  uniqueCount: number;
  segmentCount: number;
  accentHex: string;
  secondaryHex: string;
}

export interface DatasetSummary {
  name: string;
  genreCount: number;
  originalRecordings: number;
  uniqueTracks: number;
  duplicateTracksRemoved: number;
  extractedSegments: number;
  sampleRateHz: number;
  segmentDurationSeconds: number;
  trackDurationSeconds: number;
  spectrogramShape: string;
  note: string;
}

export interface HealthResponse {
  status: string;
  service: string;
  runtime: string;
  database: string;
  database_ready: boolean;
  fastapi_configured: boolean;
  fastapi_connected: boolean;
  model_file_present: boolean;
  model_loaded: boolean;
  model_connected: boolean;
  expected_model_path: string;
  max_upload_mb: number;
  timestamp: string;
}

export interface ArchitectureLayer {
  name: string;
  detail: string;
}

export interface ModelInfoResponse {
  architecture: string;
  framework: string;
  dataset: string;
  input_shape: number[];
  input_description: string;
  sample_rate_hz: number;
  segment_duration_seconds: number;
  classes: string[];
  num_classes: number;
  unique_tracks: number;
  total_segments: number;
  model_path: string;
  model_file_present: boolean;
  model_loaded: boolean;
  connected: boolean;
  status_message: string;
  layers: ArchitectureLayer[];
}

export interface PerGenreMetric {
  genre: string;
  precision: number;
  recall: number;
  f1_score: number;
  support: number;
}

export interface ModelMetricsResponse {
  available: boolean;
  message?: string;
  detail?: string;
  source?: string;
  test_accuracy?: number;
  precision?: number;
  recall?: number;
  f1_score?: number;
  history?: {
    epochs: number[];
    train_accuracy: number[];
    val_accuracy: number[];
    train_loss: number[];
    val_loss: number[];
  };
  confusion_matrix?: {
    labels: string[];
    matrix: number[][];
  };
  classification_report?: PerGenreMetric[];
}

export interface PredictionResult {
  success: true;
  id: string;
  filename: string;
  file_size_bytes: number;
  predicted_genre: string;
  confidence: number;
  probabilities: Record<string, number>;
  audio_duration_seconds: number | null;
  analysis_duration_ms: number;
  created_at: string;
}

export interface PredictionErrorResponse {
  success: false;
  connected?: boolean;
  error: string;
  detail?: string;
}

export interface AnalysisHistoryItem {
  id: string;
  filename: string;
  file_size_bytes: number;
  predicted_genre: string;
  confidence: number;
  probabilities: Record<string, number>;
  audio_duration_seconds: number | null;
  analysis_duration_ms: number | null;
  model_source: string;
  created_at: string;
}

export interface AppPreferences {
  theme: 'dark' | 'light';
  accent: 'violet' | 'ocean' | 'emerald' | 'amber';
  animationsEnabled: boolean;
  autoPlayPreview: boolean;
  defaultSpectrogramScale: 'inferno' | 'sonic' | 'cyan';
  maxUploadPreferenceMb: number;
}

export interface AudioSignalPreview {
  durationSeconds: number;
  sampleRate: number;
  channels: number;
  waveformPeaks: number[];
  spectrogram: number[][];
  rmsEnergy: number;
  peakAmplitude: number;
}
