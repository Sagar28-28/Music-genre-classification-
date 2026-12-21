import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Trash2, Eye, ArrowUpDown, History, X, Loader2 } from 'lucide-react';
import { sonicApi } from '../services/api';
import { formatDuration, formatPercent, formatBytes } from '../utils/audioAnalysis';
import { useToast } from '../components/Toast';
import type { AnalysisHistoryItem, GenreInfo } from '../types/sonic';

interface AnalysisHistoryPageProps {
  genres: GenreInfo[];
}

export function AnalysisHistoryPage({ genres }: AnalysisHistoryPageProps) {
  const { notify } = useToast();
  const [items, setItems] = useState<AnalysisHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [genreFilter, setGenreFilter] = useState('all');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');

  const [selected, setSelected] = useState<AnalysisHistoryItem | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const fetchHistory = useCallback(
    (signal?: AbortSignal) => {
      setLoading(true);
      setFetchError(null);
      return sonicApi
        .getHistory({ genre: genreFilter, search, sort: sortOrder }, signal)
        .then((res) => setItems(res.items))
        .catch((err) => {
          if ((err as { name?: string }).name === 'AbortError') return;
          setFetchError('Unable to load analysis history from the SQLite backend.');
          notify('Failed to load analysis history.', 'error');
        })
        .finally(() => setLoading(false));
    },
    [genreFilter, search, sortOrder, notify],
  );

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void fetchHistory(controller.signal);
    }, 180);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [fetchHistory]);

  useEffect(() => {
    if (!selected) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelected(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selected]);

  const handleDeleteOne = async (id: string) => {
    try {
      await sonicApi.deleteHistoryItem(id);
      setItems((prev) => prev.filter((item) => item.id !== id));
      if (selected?.id === id) setSelected(null);
      notify('Analysis record deleted.', 'success');
    } catch {
      notify('Unable to delete analysis record.', 'error');
    }
  };

  const handleClearAll = async () => {
    try {
      await sonicApi.clearHistory();
      setItems([]);
      setConfirmClearAll(false);
      setSelected(null);
      notify('All analysis history cleared.', 'success');
    } catch {
      notify('Unable to clear analysis history.', 'error');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-10 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-6">
        <div>
          <p className="text-xs font-medium text-[var(--accent-secondary)] mb-2">SQLite Storage</p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--text-primary)]">
            Analysis History
          </h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            Search, filter, inspect, or remove past genre predictions persisted in your local database.
          </p>
        </div>

        {items.length > 0 && (
          confirmClearAll ? (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleClearAll}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-rose-600 text-white hover:bg-rose-500 cursor-pointer"
              >
                Confirm Clear All
              </button>
              <button
                type="button"
                onClick={() => setConfirmClearAll(false)}
                className="px-3 py-2 rounded-lg text-xs font-medium bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClearAll(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium bg-[var(--bg-card)] border border-[var(--border-subtle)] text-rose-400 hover:border-rose-400/50 cursor-pointer shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear All History
            </button>
          )
        )}
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by filename, genre, or analysis ID..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl text-sm bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
          />
        </div>

        <select
          value={genreFilter}
          onChange={(e) => setGenreFilter(e.target.value)}
          aria-label="Filter history by genre"
          className="px-4 py-2.5 rounded-xl text-sm bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
        >
          <option value="all">All Genres</option>
          {genres.map((g) => (
            <option key={g.id} value={g.name}>{g.name}</option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => setSortOrder((s) => (s === 'desc' ? 'asc' : 'desc'))}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-strong)] cursor-pointer whitespace-nowrap shrink-0"
        >
          <ArrowUpDown className="w-4 h-4 text-[var(--text-muted)]" />
          {sortOrder === 'desc' ? 'Newest First' : 'Oldest First'}
        </button>
      </div>

      {/* Table / States */}
      {loading ? (
        <div className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-16 flex items-center justify-center gap-3 text-sm text-[var(--text-secondary)]">
          <Loader2 className="w-4 h-4 animate-spin text-[var(--accent-primary)]" />
          Loading records...
        </div>
      ) : fetchError ? (
        <div className="rounded-2xl bg-[var(--bg-card)] border border-rose-400/35 p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-sm text-rose-400">{fetchError}</p>
          <button
            type="button"
            onClick={() => void fetchHistory()}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-strong)] cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-12 sm:p-16 text-center">
          <div className="w-12 h-12 mx-auto rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-muted)] mb-4">
            <History className="w-6 h-6" />
          </div>
          <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">
            No history records found
          </h2>
          <p className="mt-2 text-sm text-[var(--text-secondary)] max-w-md mx-auto">
            {search || genreFilter !== 'all'
              ? 'No saved analyses match your current search or filter.'
              : 'Completed CNN predictions will be saved automatically in SQLite without storing uploaded audio files.'}
          </p>
          {!search && genreFilter === 'all' && (
            <div className="mt-6">
              <Link
                to="/analyze"
                className="inline-flex items-center px-5 py-2.5 rounded-xl text-sm font-semibold text-white sonic-gradient-bg hover:opacity-90"
              >
                Analyze Your First Track
              </Link>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] overflow-x-auto">
          <table className="w-full text-sm min-w-[680px]">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-xs text-[var(--text-muted)]">
                <th className="px-6 py-3.5 text-left font-medium">Filename</th>
                <th className="px-4 py-3.5 text-left font-medium">Predicted Genre</th>
                <th className="px-4 py-3.5 text-right font-medium">Confidence</th>
                <th className="px-4 py-3.5 text-right font-medium">Duration</th>
                <th className="px-4 py-3.5 text-right font-medium">Timestamp</th>
                <th className="px-6 py-3.5 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {items.map((item) => (
                <tr key={item.id} className="hover:bg-[var(--bg-secondary)]/55 transition-colors">
                  <td className="px-6 py-3.5">
                    <div className="font-medium text-[var(--text-primary)] truncate max-w-[240px]">
                      {item.filename}
                    </div>
                    <div className="text-[11px] font-mono text-[var(--text-muted)] truncate max-w-[180px]">
                      {item.id}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-[var(--text-primary)] font-medium">
                    {item.predicted_genre}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono tabular-nums text-[var(--accent-secondary)]">
                    {formatPercent(item.confidence)}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono tabular-nums text-[var(--text-secondary)]">
                    {formatDuration(item.audio_duration_seconds)}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono tabular-nums text-xs text-[var(--text-muted)]">
                    {new Date(item.created_at).toLocaleString()}
                  </td>
                  <td className="px-6 py-3.5">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setSelected(item)}
                        className="p-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-card)] cursor-pointer"
                        aria-label={`View details for ${item.filename}`}
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteOne(item.id)}
                        className="p-2 rounded-lg text-[var(--text-secondary)] hover:text-rose-400 hover:bg-[var(--bg-card)] cursor-pointer"
                        aria-label={`Delete ${item.filename}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Detail Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm"
          onClick={() => setSelected(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-[var(--bg-card)] border border-[var(--border-strong)] p-6 sm:p-7 space-y-5 shadow-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
              <div className="min-w-0">
                <p className="text-xs font-mono text-[var(--text-muted)] truncate">{selected.id}</p>
                <h2 className="font-display text-lg font-semibold text-[var(--text-primary)] truncate mt-1">
                  {selected.filename}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                aria-label="Close record details"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-xs text-[var(--text-muted)]">Predicted Genre</p>
                <p className="font-display text-xl font-bold text-[var(--text-primary)] mt-0.5">
                  {selected.predicted_genre}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-[var(--text-muted)]">Confidence</p>
                <p className="font-mono text-xl font-semibold tabular-nums text-[var(--accent-secondary)] mt-0.5">
                  {formatPercent(selected.confidence)}
                </p>
              </div>
              <div>
                <p className="text-xs text-[var(--text-muted)]">File Size</p>
                <p className="font-mono tabular-nums text-xs text-[var(--text-primary)] mt-0.5">
                  {formatBytes(selected.file_size_bytes)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-[var(--text-muted)]">Audio Duration</p>
                <p className="font-mono tabular-nums text-xs text-[var(--text-primary)] mt-0.5">
                  {formatDuration(selected.audio_duration_seconds)}
                </p>
              </div>
            </div>

            {Object.keys(selected.probabilities).length > 0 && (
              <div className="pt-4 border-t border-[var(--border-subtle)] space-y-2.5">
                <p className="text-xs font-medium text-[var(--text-muted)]">Class Probabilities</p>
                <div className="space-y-2">
                  {Object.entries(selected.probabilities)
                    .sort(([, a], [, b]) => b - a)
                    .map(([genre, prob]) => (
                      <div key={genre} className="space-y-1">
                        <div className="flex justify-between text-xs font-mono tabular-nums">
                          <span className="capitalize text-[var(--text-primary)]">{genre}</span>
                          <span className="text-[var(--text-secondary)]">{formatPercent(prob)}</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-[var(--bg-secondary)] overflow-hidden">
                          <div
                            className="h-full rounded-full sonic-gradient-bg"
                            style={{ width: `${Math.max(1, prob * 100)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
