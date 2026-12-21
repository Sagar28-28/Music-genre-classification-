import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Upload,
  Play,
  Pause,
  Trash2,
  RefreshCw,
  AlertTriangle,
  AudioWaveform,
  Loader2,
  CheckCircle2,
  X,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Cell,
} from 'recharts';
import { WaveformVisualizer, SpectrogramVisualizer } from '../components/AudioCanvas';
import { usePreferences } from '../hooks/usePreferences';
import { useToast } from '../components/Toast';
import { sonicApi } from '../services/api';
import {
  computeAudioSignalPreview,
  formatBytes,
  formatDuration,
  formatPercent,
} from '../utils/audioAnalysis';
import type {
  AudioSignalPreview,
  GenreInfo,
  HealthResponse,
  PredictionResult,
} from '../types/sonic';

interface MusicAnalyzerPageProps {
  genres: GenreInfo[];
  health: HealthResponse | null;
}

const ACCEPTED_EXTS = ['.wav', '.mp3', '.flac', '.ogg'];

export function MusicAnalyzerPage({ genres, health }: MusicAnalyzerPageProps) {
  const { preferences } = usePreferences();
  const { notify } = useToast();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const [file, setFile] = useState<File | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const [signalPreview, setSignalPreview] = useState<AudioSignalPreview | null>(null);
  const [extractingSignal, setExtractingSignal] = useState(false);
  const [signalError, setSignalError] = useState<string | null>(null);

  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [spectrogramScale, setSpectrogramScale] = useState<'sonic' | 'inferno' | 'cyan'>(
    preferences.defaultSpectrogramScale,
  );

  const [analyzing, setAnalyzing] = useState(false);
  const [prediction, setPrediction] = useState<PredictionResult | null>(null);
  const [analysisError, setAnalysisError] = useState<{ message: string; detail?: string } | null>(null);

  useEffect(() => {
    setSpectrogramScale(preferences.defaultSpectrogramScale);
  }, [preferences.defaultSpectrogramScale]);

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      abortRef.current?.abort();
    };
  }, [audioUrl]);

  const maxBytes = (health?.max_upload_mb ?? 25) * 1024 * 1024;

  const loadSelectedFile = async (selected: File) => {
    const dotIdx = selected.name.lastIndexOf('.');
    const ext = dotIdx >= 0 ? selected.name.slice(dotIdx).toLowerCase() : '';
    if (!ACCEPTED_EXTS.includes(ext)) {
      notify('Unsupported format. Please choose a WAV, MP3, FLAC, or OGG file.', 'error');
      return;
    }
    if (selected.size > maxBytes) {
      notify(`File exceeds the ${health?.max_upload_mb ?? 25} MB limit.`, 'error');
      return;
    }

    abortRef.current?.abort();
    if (audioUrl) URL.revokeObjectURL(audioUrl);

    const url = URL.createObjectURL(selected);
    setFile(selected);
    setAudioUrl(url);
    setPlaying(false);
    setCurrentTime(0);
    setPrediction(null);
    setAnalysisError(null);
    setSignalError(null);
    setSignalPreview(null);
    setExtractingSignal(true);

    try {
      const preview = await computeAudioSignalPreview(selected);
      setSignalPreview(preview);
      notify(`Loaded ${selected.name} and extracted Mel-spectrogram preview.`, 'success');
    } catch {
      setSignalError('Browser audio decoder could not render a waveform preview for this codec, but the file can still be sent to the backend.');
    } finally {
      setExtractingSignal(false);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) void loadSelectedFile(dropped);
  };

  const handleClear = () => {
    abortRef.current?.abort();
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setFile(null);
    setAudioUrl(null);
    setSignalPreview(null);
    setSignalError(null);
    setPlaying(false);
    setCurrentTime(0);
    setPrediction(null);
    setAnalysisError(null);
    setAnalyzing(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const togglePlayback = async () => {
    const el = audioRef.current;
    if (!el) return;
    if (playing) {
      el.pause();
      setPlaying(false);
    } else {
      try {
        await el.play();
        setPlaying(true);
      } catch {
        notify('Unable to start audio playback in this browser.', 'error');
      }
    }
  };

  const handleSeekRatio = (ratio: number) => {
    const el = audioRef.current;
    if (!el || !Number.isFinite(el.duration) || el.duration <= 0) return;
    el.currentTime = ratio * el.duration;
    setCurrentTime(el.currentTime);
  };

  const handleAnalyze = async () => {
    if (!file) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setAnalyzing(true);
    setPrediction(null);
    setAnalysisError(null);

    try {
      const response = await sonicApi.predictAudio(
        file,
        signalPreview?.durationSeconds ?? null,
        controller.signal,
      );
      if (response.success) {
        setPrediction(response);
        notify(`Classified as ${response.predicted_genre}.`, 'success');
      } else {
        setAnalysisError({
          message: response.error || 'Machine learning model not connected. Please configure the model backend.',
          detail: response.detail,
        });
      }
    } catch (err) {
      if ((err as { name?: string }).name === 'AbortError') return;
      setAnalysisError({
        message: 'Machine learning model not connected. Please configure the model backend.',
        detail: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setAnalyzing(false);
    }
  };

  const handleCancelAnalysis = () => {
    abortRef.current?.abort();
    setAnalyzing(false);
    notify('Analysis request cancelled.', 'info');
  };

  const matchedGenreInfo = useMemo(() => {
    if (!prediction) return null;
    const key = prediction.predicted_genre.toLowerCase().replace(/[^a-z]/g, '');
    return genres.find((g) => g.id === key || g.name.toLowerCase() === prediction.predicted_genre.toLowerCase()) ?? null;
  }, [prediction, genres]);

  const probabilityData = useMemo(() => {
    if (!prediction?.probabilities) return [];
    return Object.entries(prediction.probabilities)
      .map(([genreKey, prob]) => {
        const meta = genres.find((g) => g.id === genreKey.toLowerCase());
        return {
          name: meta?.name ?? genreKey.charAt(0).toUpperCase() + genreKey.slice(1),
          probability: Number((prob * 100).toFixed(2)),
          color: meta?.accentHex ?? '#9B7BFF',
          isTop: meta?.name.toLowerCase() === prediction.predicted_genre.toLowerCase() || genreKey.toLowerCase() === prediction.predicted_genre.toLowerCase(),
        };
      })
      .sort((a, b) => b.probability - a.probability);
  }, [prediction, genres]);

  const duration = signalPreview?.durationSeconds ?? (audioRef.current?.duration || 0);
  const progress = duration > 0 ? Math.min(1, currentTime / duration) : 0;

  return (
    <div className="max-w-6xl mx-auto px-6 sm:px-8 lg:px-10 py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-6">
        <div>
          <p className="text-xs font-medium text-[var(--accent-secondary)] mb-2">Audio Classification Workspace</p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--text-primary)]">
            Music Analyzer
          </h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)] max-w-2xl">
            Upload WAV, MP3, FLAC, or OGG recordings to inspect genuine waveform and Mel-spectrogram previews and submit them to the trained 4-block 2D CNN backend.
          </p>
        </div>
        <div className="text-xs font-medium shrink-0">
          {health?.model_connected ? (
            <span className="text-emerald-400">CNN backend connected</span>
          ) : (
            <span className="text-amber-400">CNN backend not connected</span>
          )}
        </div>
      </div>

      {/* Upload Dropzone */}
      {!file ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={`rounded-2xl border-2 border-dashed p-10 sm:p-16 text-center transition-colors ${
            dragging
              ? 'border-[var(--accent-primary)] bg-[var(--accent-glow)]'
              : 'border-[var(--border-strong)] bg-[var(--bg-card)] hover:border-[var(--accent-primary)]/60'
          }`}
        >
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--accent-primary)] mb-5">
            <Upload className="w-6 h-6" />
          </div>
          <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">
            Drop an audio file to inspect
          </h2>
          <p className="mt-2 text-sm text-[var(--text-secondary)] max-w-md mx-auto">
            Supports WAV, MP3, FLAC, and OGG up to {health?.max_upload_mb ?? 25} MB. Audio is processed transiently and never stored permanently.
          </p>
          <div className="mt-7">
            <input
              ref={fileInputRef}
              type="file"
              accept=".wav,.mp3,.flac,.ogg,audio/*"
              onChange={(e) => {
                const chosen = e.target.files?.[0];
                if (chosen) void loadSelectedFile(chosen);
              }}
              className="hidden"
              id="audio-file-input"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold text-white sonic-gradient-bg hover:opacity-90 transition-opacity cursor-pointer"
            >
              Browse Files
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Active File Bar */}
          <div className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-4 min-w-0">
                <button
                  type="button"
                  onClick={togglePlayback}
                  disabled={!audioUrl}
                  aria-label={playing ? 'Pause audio' : 'Play audio'}
                  className="w-12 h-12 rounded-xl sonic-gradient-bg text-white flex items-center justify-center shrink-0 hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-40"
                >
                  {playing ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
                </button>
                <div className="min-w-0">
                  <h2 className="font-display text-lg font-semibold text-[var(--text-primary)] truncate">
                    {file.name}
                  </h2>
                  <p className="mt-1 text-xs font-mono tabular-nums text-[var(--text-muted)]">
                    {formatBytes(file.size)}
                    <span className="mx-2">·</span>
                    Duration {formatDuration(duration)}
                    {signalPreview && (
                      <>
                        <span className="mx-2">·</span>
                        {(signalPreview.sampleRate / 1000).toFixed(1)} kHz
                        <span className="mx-2">·</span>
                        {signalPreview.channels === 1 ? 'Mono' : 'Stereo'}
                      </>
                    )}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".wav,.mp3,.flac,.ogg,audio/*"
                  onChange={(e) => {
                    const chosen = e.target.files?.[0];
                    if (chosen) void loadSelectedFile(chosen);
                  }}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-strong)] cursor-pointer whitespace-nowrap"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Replace
                </button>
                <button
                  type="button"
                  onClick={handleClear}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-rose-400 hover:border-rose-400/50 cursor-pointer whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove
                </button>
              </div>
            </div>

            {audioUrl && (
              <audio
                ref={audioRef}
                src={audioUrl}
                autoPlay={preferences.autoPlayPreview}
                onPlay={() => setPlaying(true)}
                onPause={() => setPlaying(false)}
                onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                onEnded={() => setPlaying(false)}
                className="w-full h-9 opacity-90"
                controls
              />
            )}

            {/* Real Extracted Waveform & Mel-Spectrogram */}
            {extractingSignal ? (
              <div className="rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-8 flex items-center justify-center gap-3 text-sm text-[var(--text-secondary)]">
                <Loader2 className="w-4 h-4 animate-spin text-[var(--accent-primary)]" />
                Extracting real waveform and Mel-spectrogram preview...
              </div>
            ) : signalPreview ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[var(--text-primary)]">Audio Waveform</span>
                    <span className="font-mono tabular-nums text-[var(--text-muted)]">
                      {formatDuration(currentTime)} / {formatDuration(duration)}
                    </span>
                  </div>
                  <WaveformVisualizer
                    peaks={signalPreview.waveformPeaks}
                    progress={progress}
                    onSeek={handleSeekRatio}
                  />
                  <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                    <span>RMS Energy: {signalPreview.rmsEnergy.toFixed(3)}</span>
                    <span>Peak Amplitude: {signalPreview.peakAmplitude.toFixed(3)}</span>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-[var(--text-primary)]">Log-Mel Spectrogram Preview</span>
                    <div className="inline-flex rounded-lg bg-[var(--bg-secondary)] p-0.5 border border-[var(--border-subtle)]">
                      {(['sonic', 'inferno', 'cyan'] as const).map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setSpectrogramScale(s)}
                          className={`px-2 py-0.5 rounded-md text-[11px] capitalize cursor-pointer ${
                            spectrogramScale === s
                              ? 'bg-[var(--bg-card)] text-[var(--text-primary)]'
                              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                  <SpectrogramVisualizer
                    matrix={signalPreview.spectrogram}
                    scale={spectrogramScale}
                    durationSeconds={signalPreview.durationSeconds}
                  />
                </div>
              </div>
            ) : signalError ? (
              <p className="text-xs text-[var(--text-muted)] bg-[var(--bg-secondary)] rounded-lg px-4 py-3 border border-[var(--border-subtle)]">
                {signalError}
              </p>
            ) : null}

            {/* Analyze Action */}
            <div className="pt-4 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-4">
              <p className="text-xs text-[var(--text-muted)]">
                Inference runs exclusively on the configured TensorFlow/Keras 4-block 2D CNN backend.
              </p>
              <div className="flex items-center gap-3">
                {analyzing && (
                  <button
                    type="button"
                    onClick={handleCancelAnalysis}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-medium bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                    Cancel
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleAnalyze}
                  disabled={analyzing}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-semibold text-white sonic-gradient-bg hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-60 whitespace-nowrap"
                >
                  {analyzing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Analyzing Audio...
                    </>
                  ) : (
                    <>
                      <AudioWaveform className="w-4 h-4" />
                      Analyze Music
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Disconnected / Error State (Honest, Zero Fake Predictions) */}
          {analysisError && (
            <div className="rounded-2xl bg-[var(--bg-card)] border border-amber-400/35 p-6 sm:p-8 flex flex-col sm:flex-row items-start gap-5">
              <div className="w-11 h-11 rounded-xl bg-amber-500/12 border border-amber-400/30 flex items-center justify-center text-amber-400 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-3 flex-1">
                <h3 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                  {analysisError.message}
                </h3>
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                  {analysisError.detail ||
                    'SONIC AI never fabricates predictions or substitutes another classifier for the trained CNN. Place your trained model artifact at models/music_genre_cnn.keras, start the FastAPI service, and set FASTAPI_URL.'}
                </p>
                <div className="rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-4 text-xs font-mono text-[var(--text-secondary)] space-y-1.5 overflow-x-auto">
                  <div className="text-[var(--text-muted)]">1. Place trained model at <span className="text-[var(--text-primary)]">models/music_genre_cnn.keras</span></div>
                  <div className="text-[var(--text-muted)]">2. Start FastAPI: <span className="text-[var(--text-primary)]">uvicorn backend.app.main:app --port 8000</span></div>
                  <div className="text-[var(--text-muted)]">3. Connect UI: <span className="text-[var(--text-primary)]">FASTAPI_URL=http://127.0.0.1:8000 npm run dev</span> (or run <span className="text-[var(--text-primary)]">start_project.bat</span>)</div>
                </div>
                <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
                  <Link to="/model" className="text-[var(--accent-secondary)] font-medium hover:underline">
                    View Model Setup & Architecture
                  </Link>
                  <Link to="/settings" className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline">
                    Check Backend Diagnostics
                  </Link>
                </div>
              </div>
            </div>
          )}

          {/* Real Prediction Results */}
          {prediction && (
            <div className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-6 sm:p-8 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[var(--border-subtle)]">
                <div>
                  <p className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 mb-2">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Inference Complete
                  </p>
                  <h3 className="font-display text-3xl sm:text-4xl font-bold text-[var(--text-primary)]">
                    {prediction.predicted_genre}
                  </h3>
                  {matchedGenreInfo && (
                    <p className="mt-2 text-sm text-[var(--text-secondary)] max-w-xl">
                      {matchedGenreInfo.shortDescription}
                    </p>
                  )}
                </div>
                <div className="text-left sm:text-right shrink-0">
                  <div className="font-mono text-3xl sm:text-4xl font-semibold tabular-nums sonic-gradient-text">
                    {formatPercent(prediction.confidence)}
                  </div>
                  <div className="mt-1 text-xs font-mono tabular-nums text-[var(--text-muted)]">
                    Confidence · {prediction.analysis_duration_ms} ms
                  </div>
                </div>
              </div>

              <div>
                <h4 className="font-display text-sm font-semibold text-[var(--text-primary)] mb-4">
                  Probability Distribution (All 10 GTZAN Genres)
                </h4>
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={probabilityData} layout="vertical" margin={{ top: 4, right: 24, left: 20, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(146,152,176,0.12)" horizontal={false} />
                      <XAxis
                        type="number"
                        domain={[0, 100]}
                        tickFormatter={(v) => `${v}%`}
                        tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={76}
                        tick={{ fill: 'var(--text-primary)', fontSize: 12 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        formatter={(value: unknown) => [`${Number(value).toFixed(2)}%`, 'Probability']}
                        contentStyle={{
                          backgroundColor: '#15192a',
                          border: '1px solid rgba(255,255,255,0.12)',
                          borderRadius: '10px',
                          color: '#f7f7ff',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="probability" radius={[0, 6, 6, 0]} barSize={18}>
                        {probabilityData.map((entry) => (
                          <Cell key={entry.name} fill={entry.isTop ? '#39D5FF' : entry.color} fillOpacity={entry.isTop ? 1 : 0.72} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
