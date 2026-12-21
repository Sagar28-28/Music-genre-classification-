import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  AudioWaveform,
  BarChart3,
  Cpu,
  History,
  Layers,
  Sparkles,
} from 'lucide-react';
import { HeroWaveform } from '../components/AudioCanvas';
import { GenreArtwork } from '../components/GenreArtwork';
import { SonicLogo } from '../components/SonicLogo';
import { MEDIA_ASSETS } from '../data/genreVisuals';
import type { DatasetSummary, GenreInfo, HealthResponse } from '../types/sonic';

interface HomePageProps {
  genres: GenreInfo[];
  dataset: DatasetSummary | null;
  health: HealthResponse | null;
}

const FEATURES = [
  {
    icon: Cpu,
    title: 'AI Music Classification',
    description:
      'Designed for a 4-block 2D Convolutional Neural Network trained on 128 × 130 Mel-spectrogram representations across ten GTZAN genres.',
    span: 'lg:col-span-2',
  },
  {
    icon: AudioWaveform,
    title: 'Real-Time Audio Analysis',
    description:
      'Upload WAV, MP3, FLAC, or OGG recordings to inspect waveform dynamics, RMS energy, and playback directly in the browser.',
    span: 'lg:col-span-1',
  },
  {
    icon: Layers,
    title: 'Mel-Spectrogram Visualization',
    description:
      'Compute real log-scaled Mel-frequency spectrograms from your uploaded track using FFT signal processing and selectable color scales.',
    span: 'lg:col-span-1',
  },
  {
    icon: BarChart3,
    title: 'Genre Probability Distribution',
    description:
      'Compare softmax output probabilities across all ten genres simultaneously when the trained CNN inference backend is connected.',
    span: 'lg:col-span-2',
  },
  {
    icon: Sparkles,
    title: 'Music Intelligence Dashboard',
    description:
      'Track aggregate analysis volume, top genres, confidence distributions, and temporal trends drawn exclusively from saved SQLite records.',
    span: 'lg:col-span-1',
  },
  {
    icon: History,
    title: 'Analysis History',
    description:
      'Search, filter by genre, sort chronologically, inspect individual prediction records, and clear history with confirmation.',
    span: 'lg:col-span-2',
  },
];

const WORKFLOW_STEPS = [
  {
    num: '01',
    title: 'Upload Audio Track',
    detail: 'Drag and drop WAV, MP3, FLAC, or OGG audio. Files are validated strictly for type and size before processing.',
  },
  {
    num: '02',
    title: 'Extract Mel-Spectrogram',
    detail: 'Audio is resampled to 22,050 Hz, sliced into 3-second segments, and transformed into 128 × 130 log-Mel feature maps.',
  },
  {
    num: '03',
    title: '2D CNN Inference',
    detail: 'The trained TensorFlow/Keras 4-block CNN evaluates segment spectrograms and averages softmax probabilities across ten genres.',
  },
  {
    num: '04',
    title: 'Visualize & Persist',
    detail: 'Inspect predicted genre, confidence score, full probability distribution, and save completed results to SQLite history.',
  },
];

const TECH_STACK = [
  { name: 'Python & FastAPI', role: 'Model inference REST API' },
  { name: 'TensorFlow / Keras', role: '4-block 2D CNN architecture' },
  { name: 'Librosa & SoundFile', role: 'Mel-spectrogram DSP pipeline' },
  { name: 'Scikit-learn & NumPy', role: 'Evaluation metrics & tensors' },
  { name: 'React & TypeScript', role: 'Interactive web workspace' },
  { name: 'SQLite', role: 'Local analysis history store' },
];

export function HomePage({ genres, dataset, health }: HomePageProps) {
  const datasetStats = [
    { value: dataset?.genreCount ?? 10, label: 'Music Genres', note: 'Balanced GTZAN taxonomy' },
    { value: (dataset?.originalRecordings ?? 1000).toLocaleString(), label: 'Original Recordings', note: '30-second audio clips' },
    { value: (dataset?.uniqueTracks ?? 986).toLocaleString(), label: 'Unique Tracks', note: 'After exact duplicate removal' },
    { value: (dataset?.extractedSegments ?? 9860).toLocaleString(), label: 'Spectrogram Segments', note: '128 × 130 Mel-spectrograms' },
  ];

  return (
    <div className="w-full">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-[var(--border-subtle)]">
        <div className="absolute inset-0 pointer-events-none">
          <img
            src={MEDIA_ASSETS.heroStage}
            alt="Acoustic mastering studio backdrop"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover opacity-30 dark:opacity-45"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[var(--bg-primary)]/75 via-[var(--bg-primary)]/82 to-[var(--bg-primary)]" />
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(60% 50% at 50% 15%, rgba(155,123,255,0.22) 0%, rgba(57,213,255,0.08) 45%, transparent 75%)',
            }}
          />
        </div>

        <div className="relative max-w-6xl mx-auto px-6 sm:px-10 pt-16 pb-16 lg:pt-24 lg:pb-24 text-center">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          >
            <p className="text-xs font-medium tracking-wide text-[var(--text-secondary)] mb-5">
              GTZAN Music Genre Dataset
              <span className="mx-2.5 text-[var(--text-muted)]">·</span>
              4-Block 2D Convolutional Neural Network
            </p>
            <h1
              className="font-display font-bold tracking-tight text-[var(--text-primary)] mx-auto max-w-4xl leading-[1.08]"
              style={{ fontSize: 'clamp(2.25rem, 4.4vw, 3.85rem)', textWrap: 'balance' }}
            >
              Every Sound Has a Story.{' '}
              <span className="sonic-gradient-text">Discover Its Genre with AI.</span>
            </h1>
            <p className="mt-6 text-base sm:text-lg text-[var(--text-secondary)] max-w-2xl mx-auto leading-relaxed">
              An intelligent music classification platform that transforms audio into meaningful musical insights using deep learning.
            </p>

            <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
              <Link
                to="/analyze"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold text-white sonic-gradient-bg hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
              >
                Analyze Your Music
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/genres"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold text-[var(--text-primary)] bg-[var(--bg-card)]/90 border border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] transition-colors whitespace-nowrap shrink-0"
              >
                Explore Genres
              </Link>
            </div>

            <div className="mt-12 lg:mt-14">
              <HeroWaveform />
              <p className="mt-3 text-xs text-[var(--text-muted)]">
                {health?.model_connected
                  ? 'CNN inference backend connected and ready for uploaded audio.'
                  : 'Frontend and REST API active · connect the FastAPI CNN backend for live genre inference.'}
              </p>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Dataset Statistics (Explicitly separated from Model Performance) */}
      <section className="max-w-6xl mx-auto px-6 sm:px-10 py-14 lg:py-20 border-b border-[var(--border-subtle)]">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs font-medium text-[var(--accent-secondary)] mb-2">Dataset Foundation</p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
              GTZAN Corpus Statistics
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] max-w-md">
            These figures describe dataset composition after exact duplicate exclusion. Model evaluation metrics are tracked separately on the Model Performance page.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-[var(--border-subtle)] rounded-2xl overflow-hidden border border-[var(--border-subtle)]">
          {datasetStats.map((stat) => (
            <div key={stat.label} className="bg-[var(--bg-card)] p-6 sm:p-7">
              <div className="font-mono text-3xl sm:text-4xl font-semibold tabular-nums text-[var(--text-primary)]">
                {stat.value}
              </div>
              <div className="mt-2 text-sm font-medium text-[var(--text-primary)]">{stat.label}</div>
              <div className="mt-1 text-xs text-[var(--text-muted)]">{stat.note}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Feature Capabilities (Asymmetric Bento) */}
      <section className="max-w-6xl mx-auto px-6 sm:px-10 py-14 lg:py-20 border-b border-[var(--border-subtle)]">
        <div className="max-w-2xl mb-10">
          <p className="text-xs font-medium text-[var(--accent-primary)] mb-2">Platform Capabilities</p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
            Built for transparent audio intelligence
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <div
                key={feature.title}
                className={`rounded-2xl p-6 sm:p-7 bg-[var(--bg-card)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] transition-colors ${feature.span}`}
              >
                <div className="w-10 h-10 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--accent-primary)] mb-5">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                  {feature.title}
                </h3>
                <p className="mt-2.5 text-sm text-[var(--text-secondary)] leading-relaxed max-w-xl">
                  {feature.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* How It Works */}
      <section className="max-w-6xl mx-auto px-6 sm:px-10 py-14 lg:py-20 border-b border-[var(--border-subtle)]">
        <div className="max-w-2xl mb-10">
          <p className="text-xs font-medium text-[var(--accent-secondary)] mb-2">Methodology</p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
            How audio becomes a genre prediction
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {WORKFLOW_STEPS.map((step) => (
            <div key={step.num} className="pt-5 border-t border-[var(--border-strong)]">
              <span className="font-mono text-xs tabular-nums text-[var(--accent-primary)]">{step.num}</span>
              <h3 className="mt-2 font-display text-base font-semibold text-[var(--text-primary)]">
                {step.title}
              </h3>
              <p className="mt-2 text-sm text-[var(--text-secondary)] leading-relaxed">{step.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Music Genres Overview */}
      <section className="max-w-6xl mx-auto px-6 sm:px-10 py-14 lg:py-20 border-b border-[var(--border-subtle)]">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs font-medium text-[var(--accent-primary)] mb-2">Ten GTZAN Classes</p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
              Explore the acoustic spectrum
            </h2>
          </div>
          <Link
            to="/genres"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent-secondary)] hover:underline whitespace-nowrap shrink-0"
          >
            View all ten genres
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {genres.slice(0, 5).map((genre) => (
            <Link
              key={genre.id}
              to={`/genres?select=${genre.id}`}
              className="group rounded-2xl overflow-hidden bg-[var(--bg-card)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] transition-colors"
            >
              <GenreArtwork genre={genre} className="aspect-[4/3]" />
              <div className="p-3.5">
                <div className="font-display text-sm font-semibold text-[var(--text-primary)]">
                  {genre.name}
                </div>
                <div className="mt-0.5 text-xs font-mono tabular-nums text-[var(--text-muted)]">
                  {genre.uniqueCount} unique tracks
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Technology Stack */}
      <section className="max-w-6xl mx-auto px-6 sm:px-10 py-14 lg:py-20 border-b border-[var(--border-subtle)]">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-10 items-start">
          <div>
            <p className="text-xs font-medium text-[var(--accent-secondary)] mb-2">Architecture</p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
              Modern full-stack ML engineering
            </h2>
            <p className="mt-3 text-sm text-[var(--text-secondary)] leading-relaxed">
              Modular separation between the audio DSP pipeline, Keras model service, REST API, SQLite persistence, and React visualization workspace.
            </p>
          </div>
          <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {TECH_STACK.map((item) => (
              <div
                key={item.name}
                className="flex items-center justify-between gap-4 py-4 px-5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)]"
              >
                <span className="font-medium text-sm text-[var(--text-primary)]">{item.name}</span>
                <span className="text-xs text-[var(--text-muted)] text-right">{item.role}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="max-w-6xl mx-auto px-6 sm:px-10 py-16 lg:py-24">
        <div className="rounded-3xl p-8 sm:p-12 lg:p-16 text-center bg-[var(--bg-secondary)] border border-[var(--border-subtle)]">
          <h2
            className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[var(--text-primary)] max-w-2xl mx-auto"
            style={{ textWrap: 'balance' }}
          >
            Ready to inspect the spectrum behind your audio?
          </h2>
          <p className="mt-4 text-sm sm:text-base text-[var(--text-secondary)] max-w-xl mx-auto">
            Upload a track to compute real-time waveform and Mel-spectrogram previews, or verify your CNN backend connection status.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Link
              to="/analyze"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold text-white sonic-gradient-bg hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
            >
              Open Music Analyzer
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/model"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold text-[var(--text-primary)] bg-[var(--bg-card)] border border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] transition-colors whitespace-nowrap shrink-0"
            >
              View Model Architecture
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-secondary)]/50">
        <div className="max-w-6xl mx-auto px-6 sm:px-10 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <SonicLogo size="sm" />
            <p className="mt-2 text-xs text-[var(--text-muted)]">
              Discover the intelligence behind every sound.
            </p>
          </div>
          <nav className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[var(--text-secondary)]">
            <Link to="/analyze" className="hover:text-[var(--text-primary)] transition-colors">Analyzer</Link>
            <Link to="/genres" className="hover:text-[var(--text-primary)] transition-colors">Genres</Link>
            <Link to="/insights" className="hover:text-[var(--text-primary)] transition-colors">Insights</Link>
            <Link to="/model" className="hover:text-[var(--text-primary)] transition-colors">Model</Link>
            <Link to="/history" className="hover:text-[var(--text-primary)] transition-colors">History</Link>
            <Link to="/about" className="hover:text-[var(--text-primary)] transition-colors">About</Link>
            <Link to="/settings" className="hover:text-[var(--text-primary)] transition-colors">Settings</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
