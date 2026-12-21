import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, ArrowRight, Loader2 } from 'lucide-react';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Cell,
} from 'recharts';
import { sonicApi } from '../services/api';
import { formatPercent } from '../utils/audioAnalysis';
import type { AnalysisHistoryItem, GenreInfo } from '../types/sonic';

interface AIInsightsPageProps {
  genres: GenreInfo[];
}

type RangeFilter = 'today' | '7d' | '30d' | 'all';

export function AIInsightsPage({ genres }: AIInsightsPageProps) {
  const [records, setRecords] = useState<AnalysisHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [range, setRange] = useState<RangeFilter>('all');

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    sonicApi
      .getHistory({ sort: 'desc' }, controller.signal)
      .then((res) => {
        setRecords(res.items);
        setError(null);
      })
      .catch((err) => {
        if ((err as { name?: string }).name === 'AbortError') return;
        setError('Unable to load saved analysis records from the backend.');
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, []);

  const filtered = useMemo(() => {
    if (range === 'all') return records;
    const now = Date.now();
    const ms =
      range === 'today'
        ? 24 * 60 * 60 * 1000
        : range === '7d'
          ? 7 * 24 * 60 * 60 * 1000
          : 30 * 24 * 60 * 60 * 1000;
    return records.filter((item) => {
      const ts = Date.parse(item.created_at);
      return Number.isFinite(ts) && now - ts <= ms;
    });
  }, [records, range]);

  const stats = useMemo(() => {
    if (filtered.length === 0) return null;
    const counts = new Map<string, number>();
    let confidenceSum = 0;
    for (const item of filtered) {
      counts.set(item.predicted_genre, (counts.get(item.predicted_genre) ?? 0) + 1);
      confidenceSum += item.confidence;
    }
    let topGenre = '';
    let topCount = 0;
    counts.forEach((c, g) => {
      if (c > topCount) {
        topGenre = g;
        topCount = c;
      }
    });

    const genreDistribution = Array.from(counts.entries())
      .map(([name, count]) => {
        const meta = genres.find((g) => g.name.toLowerCase() === name.toLowerCase() || g.id === name.toLowerCase());
        return { name, count, color: meta?.accentHex ?? '#9B7BFF' };
      })
      .sort((a, b) => b.count - a.count);

    const trendMap = new Map<string, number>();
    for (const item of [...filtered].reverse()) {
      const day = item.created_at.slice(0, 10);
      trendMap.set(day, (trendMap.get(day) ?? 0) + 1);
    }
    const trends = Array.from(trendMap.entries()).map(([date, count]) => ({ date, count }));

    const buckets = [
      { bucket: '0–49%', count: 0 },
      { bucket: '50–69%', count: 0 },
      { bucket: '70–84%', count: 0 },
      { bucket: '85–100%', count: 0 },
    ];
    for (const item of filtered) {
      const pct = item.confidence * 100;
      if (pct < 50) buckets[0].count += 1;
      else if (pct < 70) buckets[1].count += 1;
      else if (pct < 85) buckets[2].count += 1;
      else buckets[3].count += 1;
    }

    return {
      total: filtered.length,
      topGenre,
      topCount,
      avgConfidence: confidenceSum / filtered.length,
      genreDistribution,
      trends,
      confidenceBuckets: buckets,
    };
  }, [filtered, genres]);

  return (
    <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-10 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-6">
        <div>
          <p className="text-xs font-medium text-[var(--accent-primary)] mb-2">Analytics</p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--text-primary)]">
            AI Insights
          </h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            Aggregated intelligence computed strictly from completed SQLite analysis records.
          </p>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] self-start">
          {([
            ['today', 'Today'],
            ['7d', 'Last 7 days'],
            ['30d', 'Last 30 days'],
            ['all', 'All time'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setRange(key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                range === key
                  ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-16 flex items-center justify-center gap-3 text-sm text-[var(--text-secondary)]">
          <Loader2 className="w-4 h-4 animate-spin text-[var(--accent-primary)]" />
          Loading analysis insights...
        </div>
      ) : error ? (
        <div className="rounded-2xl bg-[var(--bg-card)] border border-rose-400/30 p-8 text-sm text-rose-400">
          {error}
        </div>
      ) : !stats ? (
        <div className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-12 sm:p-16 text-center">
          <div className="w-12 h-12 mx-auto rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-muted)] mb-4">
            <BarChart3 className="w-6 h-6" />
          </div>
          <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">
            No analysis insights yet
          </h2>
          <p className="mt-2 text-sm text-[var(--text-secondary)] max-w-md mx-auto leading-relaxed">
            {records.length === 0
              ? 'Once completed CNN predictions are saved to your SQLite history, genre distributions, confidence metrics, and activity trends will appear here.'
              : 'No saved analyses match the selected time window. Try selecting All time.'}
          </p>
          <div className="mt-6">
            <Link
              to="/analyze"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white sonic-gradient-bg hover:opacity-90 transition-opacity"
            >
              Open Music Analyzer
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            <div className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-6">
              <p className="text-xs text-[var(--text-muted)]">Total Analyses</p>
              <p className="mt-2 font-mono text-3xl font-semibold tabular-nums text-[var(--text-primary)]">
                {stats.total}
              </p>
            </div>
            <div className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-6">
              <p className="text-xs text-[var(--text-muted)]">Most Predicted Genre</p>
              <p className="mt-2 font-display text-3xl font-semibold text-[var(--text-primary)]">
                {stats.topGenre}
              </p>
              <p className="mt-1 text-xs font-mono tabular-nums text-[var(--text-muted)]">
                {stats.topCount} of {stats.total} tracks
              </p>
            </div>
            <div className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-6">
              <p className="text-xs text-[var(--text-muted)]">Average Confidence</p>
              <p className="mt-2 font-mono text-3xl font-semibold tabular-nums text-[var(--text-primary)]">
                {formatPercent(stats.avgConfidence)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-6">
              <h2 className="font-display text-base font-semibold text-[var(--text-primary)] mb-4">
                Genre Distribution
              </h2>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.genreDistribution} margin={{ top: 8, right: 8, left: -16, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(146,152,176,0.14)" vertical={false} />
                    <XAxis dataKey="name" tick={{ fill: 'var(--text-secondary)', fontSize: 12 }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fill: 'var(--text-secondary)', fontSize: 12 }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#15192a', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '10px', color: '#f7f7ff', fontSize: '12px' }}
                    />
                    <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={42}>
                      {stats.genreDistribution.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-6">
              <h2 className="font-display text-base font-semibold text-[var(--text-primary)] mb-4">
                Confidence Distribution
              </h2>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.confidenceBuckets} margin={{ top: 8, right: 8, left: -16, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(146,152,176,0.14)" vertical={false} />
                    <XAxis dataKey="bucket" tick={{ fill: 'var(--text-secondary)', fontSize: 12 }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fill: 'var(--text-secondary)', fontSize: 12 }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#15192a', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '10px', color: '#f7f7ff', fontSize: '12px' }}
                    />
                    <Bar dataKey="count" fill="#39D5FF" radius={[6, 6, 0, 0]} maxBarSize={48} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          <section className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-6">
            <h2 className="font-display text-base font-semibold text-[var(--text-primary)] mb-4">
              Prediction Trends
            </h2>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={stats.trends} margin={{ top: 8, right: 12, left: -16, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(146,152,176,0.14)" vertical={false} />
                  <XAxis dataKey="date" tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#15192a', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '10px', color: '#f7f7ff', fontSize: '12px' }}
                  />
                  <Line type="monotone" dataKey="count" stroke="#9B7BFF" strokeWidth={2} dot={{ r: 3, fill: '#39D5FF' }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] overflow-hidden">
            <div className="px-6 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">Recent Activity</h2>
              <Link to="/history" className="text-xs text-[var(--accent-secondary)] hover:underline">
                View full history
              </Link>
            </div>
            <div className="divide-y divide-[var(--border-subtle)]">
              {filtered.slice(0, 6).map((item) => (
                <div key={item.id} className="px-6 py-3.5 flex items-center justify-between gap-4 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium text-[var(--text-primary)] truncate">{item.filename}</p>
                    <p className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
                      {new Date(item.created_at).toLocaleString()}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-medium text-[var(--text-primary)]">{item.predicted_genre}</p>
                    <p className="text-xs font-mono tabular-nums text-[var(--accent-secondary)]">
                      {formatPercent(item.confidence)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
