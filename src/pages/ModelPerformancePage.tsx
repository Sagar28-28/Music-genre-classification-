import { useEffect, useState } from 'react';
import { ArrowDown, Cpu, Loader2, AlertCircle } from 'lucide-react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from 'recharts';
import { sonicApi } from '../services/api';
import { formatPercent } from '../utils/audioAnalysis';
import type { ModelInfoResponse, ModelMetricsResponse } from '../types/sonic';

const DEFAULT_PIPELINE = [
  { name: 'Input Audio', detail: '22,050 Hz mono waveform (3s segments)' },
  { name: 'Audio Preprocessing', detail: 'Resampling, peak normalization & framing' },
  { name: 'Mel-Spectrogram', detail: '128 Mel bins × 130 frames (log-dB scaled)' },
  { name: 'Convolutional Block 1', detail: 'Conv2D(32, 3×3) + BatchNorm + ReLU + MaxPool + Dropout' },
  { name: 'Convolutional Block 2', detail: 'Conv2D(64, 3×3) + BatchNorm + ReLU + MaxPool + Dropout' },
  { name: 'Convolutional Block 3', detail: 'Conv2D(128, 3×3) + BatchNorm + ReLU + MaxPool + Dropout' },
  { name: 'Convolutional Block 4', detail: 'Conv2D(256, 3×3) + BatchNorm + ReLU + MaxPool + Dropout' },
  { name: 'Global Average Pooling', detail: 'Spatial feature map aggregation' },
  { name: 'Dense Layer', detail: 'Fully connected representation + Dropout' },
  { name: 'Softmax Output', detail: '10-class probability distribution' },
  { name: 'Predicted Music Genre', detail: 'Argmax genre label with confidence score' },
];

export function ModelPerformancePage() {
  const [info, setInfo] = useState<ModelInfoResponse | null>(null);
  const [metrics, setMetrics] = useState<ModelMetricsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const loadModelData = (signal?: AbortSignal) => {
    setLoading(true);
    setFetchError(null);
    return Promise.all([
      sonicApi.getModelInfo(signal),
      sonicApi.getModelMetrics(signal),
    ])
      .then(([infoRes, metricsRes]) => {
        setInfo(infoRes);
        setMetrics(metricsRes);
      })
      .catch((err) => {
        if ((err as { name?: string }).name === 'AbortError') return;
        setFetchError('Unable to reach the model metadata API. Check that the backend server is running.');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    const controller = new AbortController();
    void loadModelData(controller.signal);
    return () => controller.abort();
  }, []);

  const curveData =
    metrics?.available && metrics.history
      ? metrics.history.epochs.map((epoch, idx) => ({
          epoch,
          trainAcc: Number(((metrics.history!.train_accuracy[idx] ?? 0) * 100).toFixed(2)),
          valAcc: Number(((metrics.history!.val_accuracy[idx] ?? 0) * 100).toFixed(2)),
          trainLoss: Number((metrics.history!.train_loss[idx] ?? 0).toFixed(4)),
          valLoss: Number((metrics.history!.val_loss[idx] ?? 0).toFixed(4)),
        }))
      : [];

  const layers = info?.layers?.length ? info.layers : DEFAULT_PIPELINE;

  return (
    <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-10 py-10 space-y-10">
      <div className="border-b border-[var(--border-subtle)] pb-6">
        <p className="text-xs font-medium text-[var(--accent-secondary)] mb-2">Machine Learning Telemetry</p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--text-primary)]">
          Model Performance
        </h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)] max-w-2xl">
          Verified architecture specifications and real test-split evaluation metrics served directly from the model backend. No accuracy figures are fabricated.
        </p>
      </div>

      {/* Model Specs */}
      <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-px bg-[var(--border-subtle)] rounded-2xl overflow-hidden border border-[var(--border-subtle)]">
        {[
          { label: 'Architecture', value: info?.architecture ?? '4-block 2D CNN' },
          { label: 'Framework', value: info?.framework ?? 'TensorFlow / Keras' },
          { label: 'Dataset', value: info?.dataset ?? 'GTZAN' },
          { label: 'Input Tensor', value: info?.input_description ?? '128 × 130 Mel-spec' },
          { label: 'Classes', value: String(info?.num_classes ?? 10) },
          { label: 'Unique Tracks', value: String(info?.unique_tracks ?? 986) },
        ].map((spec) => (
          <div key={spec.label} className="bg-[var(--bg-card)] p-5">
            <p className="text-[11px] text-[var(--text-muted)]">{spec.label}</p>
            <p className="mt-1.5 text-sm font-semibold font-mono tabular-nums text-[var(--text-primary)]">
              {spec.value}
            </p>
          </div>
        ))}
      </section>

      {loading ? (
        <div className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-16 flex items-center justify-center gap-3 text-sm text-[var(--text-secondary)]">
          <Loader2 className="w-4 h-4 animate-spin text-[var(--accent-primary)]" />
          Checking model evaluation metrics...
        </div>
      ) : fetchError ? (
        <div className="rounded-2xl bg-[var(--bg-card)] border border-rose-400/35 p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-sm text-rose-400">{fetchError}</p>
          <button
            type="button"
            onClick={() => void loadModelData()}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-strong)] cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      ) : !metrics?.available ? (
        <section className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-8 sm:p-10 space-y-4">
          <div className="flex items-start gap-4">
            <div className="w-11 h-11 rounded-xl bg-amber-500/12 border border-amber-400/25 flex items-center justify-center text-amber-400 shrink-0">
              <AlertCircle className="w-5 h-5" />
            </div>
            <div className="space-y-2">
              <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                Evaluation results not available
              </h2>
              <p className="text-sm text-[var(--text-secondary)] max-w-2xl leading-relaxed">
                {metrics?.detail ||
                  'No verified evaluation JSON was found at outputs/metrics/evaluation.json and no FastAPI backend is connected.'}
              </p>
              <p className="text-xs font-mono text-[var(--text-muted)] pt-1">
                Expected artifact: outputs/metrics/evaluation.json · Model file: {info?.model_path ?? 'models/music_genre_cnn.keras'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4">
            {['Test Accuracy', 'Precision', 'Recall', 'F1-Score'].map((label) => (
              <div key={label} className="rounded-xl p-4 bg-[var(--bg-secondary)] border border-[var(--border-subtle)]">
                <p className="text-xs text-[var(--text-muted)]">{label}</p>
                <p className="mt-1.5 font-mono text-2xl text-[var(--text-muted)]">—</p>
              </div>
            ))}
          </div>
        </section>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-5">
            {[
              { label: 'Test Accuracy', value: formatPercent(metrics.test_accuracy) },
              { label: 'Precision', value: formatPercent(metrics.precision) },
              { label: 'Recall', value: formatPercent(metrics.recall) },
              { label: 'F1-Score', value: formatPercent(metrics.f1_score) },
            ].map((kpi) => (
              <div key={kpi.label} className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-6">
                <p className="text-xs text-[var(--text-muted)]">{kpi.label}</p>
                <p className="mt-2 font-mono text-3xl font-semibold tabular-nums text-[var(--text-primary)]">
                  {kpi.value}
                </p>
              </div>
            ))}
          </div>

          {curveData.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-6">
                <h2 className="font-display text-base font-semibold text-[var(--text-primary)] mb-4">
                  Training vs Validation Accuracy (%)
                </h2>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={curveData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(146,152,176,0.14)" vertical={false} />
                      <XAxis dataKey="epoch" tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} />
                      <YAxis domain={[0, 100]} tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} />
                      <Tooltip contentStyle={{ backgroundColor: '#15192a', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '10px', color: '#f7f7ff', fontSize: '12px' }} />
                      <Legend />
                      <Line type="monotone" dataKey="trainAcc" name="Train Accuracy" stroke="#9B7BFF" strokeWidth={2} dot={false} />
                      <Line type="monotone" dataKey="valAcc" name="Validation Accuracy" stroke="#39D5FF" strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-6">
                <h2 className="font-display text-base font-semibold text-[var(--text-primary)] mb-4">
                  Training vs Validation Loss
                </h2>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={curveData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(146,152,176,0.14)" vertical={false} />
                      <XAxis dataKey="epoch" tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} />
                      <YAxis tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} />
                      <Tooltip contentStyle={{ backgroundColor: '#15192a', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '10px', color: '#f7f7ff', fontSize: '12px' }} />
                      <Legend />
                      <Line type="monotone" dataKey="trainLoss" name="Train Loss" stroke="#F472B6" strokeWidth={2} dot={false} />
                      <Line type="monotone" dataKey="valLoss" name="Validation Loss" stroke="#F59E0B" strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}

          {metrics.confusion_matrix && metrics.confusion_matrix.matrix.length > 0 && (
            <div className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-6 overflow-x-auto">
              <h2 className="font-display text-base font-semibold text-[var(--text-primary)] mb-4">
                Confusion Matrix
              </h2>
              <table className="w-full text-xs font-mono tabular-nums border-collapse">
                <thead>
                  <tr>
                    <th className="p-2 text-left text-[var(--text-muted)]">True \ Pred</th>
                    {metrics.confusion_matrix.labels.map((label) => (
                      <th key={label} className="p-2 text-center text-[var(--text-secondary)] capitalize">
                        {label.slice(0, 4)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {metrics.confusion_matrix.matrix.map((row, rIdx) => {
                    const rowSum = row.reduce((a, b) => a + b, 0) || 1;
                    return (
                      <tr key={metrics.confusion_matrix!.labels[rIdx]}>
                        <td className="p-2 text-[var(--text-secondary)] capitalize font-medium">
                          {metrics.confusion_matrix!.labels[rIdx]}
                        </td>
                        {row.map((val, cIdx) => {
                          const intensity = Math.min(1, val / rowSum);
                          return (
                            <td
                              key={cIdx}
                              className="p-2 text-center rounded-sm border border-[var(--bg-primary)]"
                              style={{
                                backgroundColor: `rgba(155, 123, 255, ${(0.08 + intensity * 0.72).toFixed(2)})`,
                                color: intensity > 0.45 ? '#FFFFFF' : 'var(--text-secondary)',
                              }}
                            >
                              {val}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {metrics.classification_report && metrics.classification_report.length > 0 && (
            <div className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] overflow-x-auto">
              <div className="px-6 py-4 border-b border-[var(--border-subtle)]">
                <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                  Per-Genre Classification Report
                </h2>
              </div>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-xs text-[var(--text-muted)]">
                    <th className="px-6 py-3 text-left font-medium">Genre</th>
                    <th className="px-6 py-3 text-right font-medium">Precision</th>
                    <th className="px-6 py-3 text-right font-medium">Recall</th>
                    <th className="px-6 py-3 text-right font-medium">F1-Score</th>
                    <th className="px-6 py-3 text-right font-medium">Support</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] font-mono tabular-nums text-xs">
                  {metrics.classification_report.map((row) => (
                    <tr key={row.genre} className="hover:bg-[var(--bg-secondary)]/50">
                      <td className="px-6 py-3 font-sans text-sm capitalize text-[var(--text-primary)]">{row.genre}</td>
                      <td className="px-6 py-3 text-right text-[var(--text-primary)]">{formatPercent(row.precision)}</td>
                      <td className="px-6 py-3 text-right text-[var(--text-primary)]">{formatPercent(row.recall)}</td>
                      <td className="px-6 py-3 text-right text-[var(--accent-secondary)]">{formatPercent(row.f1_score)}</td>
                      <td className="px-6 py-3 text-right text-[var(--text-muted)]">{row.support}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* CNN Architecture Visualization */}
      <section className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-3">
          <Cpu className="w-5 h-5 text-[var(--accent-primary)]" />
          <div>
            <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">
              4-Block 2D CNN Architecture Pipeline
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              End-to-end transformation from raw audio waveform to ten-genre softmax probabilities.
            </p>
          </div>
        </div>

        <div className="max-w-2xl mx-auto space-y-2">
          {layers.map((layer, idx) => (
            <div key={layer.name}>
              <div className="rounded-xl px-5 py-3.5 bg-[var(--bg-secondary)] border border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                <div className="flex items-center gap-3">
                  <span className="font-mono text-[11px] tabular-nums text-[var(--accent-primary)] w-6">
                    {(idx + 1).toString().padStart(2, '0')}
                  </span>
                  <span className="font-display text-sm font-semibold text-[var(--text-primary)]">
                    {layer.name}
                  </span>
                </div>
                <span className="text-xs text-[var(--text-secondary)] sm:text-right pl-9 sm:pl-0">
                  {layer.detail}
                </span>
              </div>
              {idx < layers.length - 1 && (
                <div className="flex justify-center py-1 text-[var(--text-muted)]" aria-hidden="true">
                  <ArrowDown className="w-3.5 h-3.5" />
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
