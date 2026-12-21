import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { X, ArrowLeftRight } from 'lucide-react';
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
import { GenreArtwork } from '../components/GenreArtwork';
import type { DatasetSummary, GenreInfo } from '../types/sonic';

interface GenreExplorerPageProps {
  genres: GenreInfo[];
  dataset: DatasetSummary | null;
}

export function GenreExplorerPage({ genres, dataset }: GenreExplorerPageProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedGenre, setSelectedGenre] = useState<GenreInfo | null>(null);
  const [compareA, setCompareA] = useState<string>('jazz');
  const [compareB, setCompareB] = useState<string>('metal');

  useEffect(() => {
    const preselect = searchParams.get('select');
    if (preselect && genres.length > 0) {
      const found = genres.find((g) => g.id === preselect.toLowerCase());
      if (found) setSelectedGenre(found);
    }
  }, [searchParams, genres]);

  useEffect(() => {
    if (!selectedGenre) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedGenre(null);
        if (searchParams.has('select')) {
          searchParams.delete('select');
          setSearchParams(searchParams, { replace: true });
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedGenre, searchParams, setSearchParams]);

  const chartData = useMemo(
    () =>
      genres.map((g) => ({
        name: g.name,
        uniqueTracks: g.uniqueCount,
        originalTracks: g.originalCount,
        segments: g.segmentCount,
        color: g.accentHex,
      })),
    [genres],
  );

  const genreA = genres.find((g) => g.id === compareA) ?? genres[0];
  const genreB = genres.find((g) => g.id === compareB) ?? genres[1];

  const closeDetail = () => {
    setSelectedGenre(null);
    if (searchParams.has('select')) {
      searchParams.delete('select');
      setSearchParams(searchParams, { replace: true });
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-10 py-10 space-y-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-8">
        <div>
          <p className="text-xs font-medium text-[var(--accent-secondary)] mb-2">GTZAN Taxonomy</p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--text-primary)]">
            Genre Explorer
          </h1>
          <p className="mt-2 text-sm sm:text-base text-[var(--text-secondary)] max-w-2xl">
            Inspect acoustic profiles, instrumentation, spectral behavior, and verified unique-track counts across all ten music genres.
          </p>
        </div>
        {dataset && (
          <div className="text-xs font-mono tabular-nums text-[var(--text-muted)] whitespace-nowrap shrink-0">
            {dataset.uniqueTracks} unique tracks · {dataset.extractedSegments.toLocaleString()} segments
          </div>
        )}
      </div>

      {/* 10 Genre Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5">
        {genres.map((genre) => (
          <button
            key={genre.id}
            type="button"
            onClick={() => setSelectedGenre(genre)}
            className="group text-left rounded-2xl overflow-hidden bg-[var(--bg-card)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] transition-all flex flex-col cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
          >
            <GenreArtwork genre={genre} className="aspect-[4/3] w-full" />
            <div className="p-4 flex-1 flex flex-col">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                  {genre.name}
                </h2>
                <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                  {genre.uniqueCount}/{genre.originalCount}
                </span>
              </div>
              <p className="mt-2 text-xs text-[var(--text-secondary)] leading-relaxed flex-1">
                {genre.shortDescription}
              </p>
              <div className="mt-3 pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                <span className="truncate">{genre.tempoRange}</span>
                <span className="text-[var(--accent-secondary)] font-medium shrink-0 ml-2">Inspect</span>
              </div>
            </div>
          </button>
        ))}
      </div>

      {/* Interactive Genre Comparison */}
      {genreA && genreB && (
        <section className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-xl font-semibold text-[var(--text-primary)] flex items-center gap-2.5">
                <ArrowLeftRight className="w-4 h-4 text-[var(--accent-primary)]" />
                Compare Genres Side-by-Side
              </h2>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                Contrast harmonic, instrumental, and spectral traits between any two GTZAN classes.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <select
                value={compareA}
                onChange={(e) => setCompareA(e.target.value)}
                aria-label="First genre to compare"
                className="px-3.5 py-2 rounded-lg text-sm bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
              >
                {genres.map((g) => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
              </select>
              <span className="text-xs text-[var(--text-muted)]">vs</span>
              <select
                value={compareB}
                onChange={(e) => setCompareB(e.target.value)}
                aria-label="Second genre to compare"
                className="px-3.5 py-2 rounded-lg text-sm bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
              >
                {genres.map((g) => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[genreA, genreB].map((g) => (
              <div
                key={g.id}
                className="rounded-xl p-5 bg-[var(--bg-secondary)] border border-[var(--border-subtle)] space-y-4"
              >
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
                  <h3 className="font-display text-lg font-semibold text-[var(--text-primary)]">{g.name}</h3>
                  <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
                    {g.tempoRange} · {g.segmentCount} segments
                  </span>
                </div>
                <dl className="space-y-3 text-sm">
                  <div>
                    <dt className="text-xs text-[var(--text-muted)]">Mood</dt>
                    <dd className="text-[var(--text-primary)] mt-0.5">{g.mood}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[var(--text-muted)]">Spectral Profile</dt>
                    <dd className="text-[var(--text-secondary)] mt-0.5 leading-relaxed">{g.spectralProfile}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[var(--text-muted)]">Typical Instruments</dt>
                    <dd className="text-[var(--text-primary)] mt-0.5">{g.instruments.join(' · ')}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[var(--text-muted)]">Musical Characteristics</dt>
                    <dd className="text-[var(--text-secondary)] mt-0.5">{g.characteristics.join(' · ')}</dd>
                  </div>
                </dl>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Dataset Distribution Chart */}
      <section className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
          <div>
            <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">
              Unique Track Distribution Across GTZAN
            </h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Original recordings start at 100 per class; 14 exact duplicate tracks were excluded prior to 3-second segmentation.
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
            Total unique: {dataset?.uniqueTracks ?? 986}
          </span>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(146,152,176,0.14)" vertical={false} />
              <XAxis dataKey="name" tick={{ fill: 'var(--text-secondary)', fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis domain={[88, 102]} tick={{ fill: 'var(--text-secondary)', fontSize: 12 }} axisLine={false} tickLine={false} />
              <Tooltip
                cursor={{ fill: 'rgba(155,123,255,0.08)' }}
                contentStyle={{
                  backgroundColor: '#15192a',
                  border: '1px solid rgba(255,255,255,0.12)',
                  borderRadius: '10px',
                  color: '#f7f7ff',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="uniqueTracks" name="Unique Tracks" radius={[6, 6, 0, 0]} maxBarSize={44}>
                {chartData.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Detail Modal */}
      {selectedGenre && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm"
          onClick={closeDetail}
          role="dialog"
          aria-modal="true"
          aria-labelledby="genre-modal-title"
        >
          <div
            className="w-full max-w-2xl rounded-2xl overflow-hidden bg-[var(--bg-card)] border border-[var(--border-strong)] shadow-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative">
              <GenreArtwork genre={selectedGenre} className="aspect-[16/7] w-full" />
              <button
                type="button"
                onClick={closeDetail}
                className="absolute top-4 right-4 p-2 rounded-full bg-black/60 text-white hover:bg-black/80 transition-colors cursor-pointer"
                aria-label="Close genre details"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="absolute bottom-4 left-6 right-6">
                <p className="text-xs font-mono tabular-nums text-white/80">
                  {selectedGenre.uniqueCount} unique tracks · {selectedGenre.segmentCount} segments · {selectedGenre.tempoRange}
                </p>
                <h2 id="genre-modal-title" className="font-display text-3xl font-bold text-white mt-1">
                  {selectedGenre.name}
                </h2>
              </div>
            </div>

            <div className="p-6 sm:p-8 space-y-6">
              <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
                {selectedGenre.description}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-4 border-t border-[var(--border-subtle)] text-sm">
                <div>
                  <h3 className="text-xs font-medium text-[var(--text-muted)] mb-1.5">Musical Mood</h3>
                  <p className="text-[var(--text-primary)]">{selectedGenre.mood}</p>
                </div>
                <div>
                  <h3 className="text-xs font-medium text-[var(--text-muted)] mb-1.5">Spectral Signature</h3>
                  <p className="text-[var(--text-primary)]">{selectedGenre.spectralProfile}</p>
                </div>
                <div>
                  <h3 className="text-xs font-medium text-[var(--text-muted)] mb-1.5">Typical Instruments</h3>
                  <p className="text-[var(--text-secondary)]">{selectedGenre.instruments.join(' · ')}</p>
                </div>
                <div>
                  <h3 className="text-xs font-medium text-[var(--text-muted)] mb-1.5">Key Characteristics</h3>
                  <p className="text-[var(--text-secondary)]">{selectedGenre.characteristics.join(' · ')}</p>
                </div>
              </div>

              <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs font-mono tabular-nums text-[var(--text-muted)]">
                <span>Original recordings: {selectedGenre.originalCount}</span>
                <span>Duplicates removed: {selectedGenre.originalCount - selectedGenre.uniqueCount}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
