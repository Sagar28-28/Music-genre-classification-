import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

const OBJECTIVES = [
  'Develop an automated music genre classification workflow using deep learning.',
  'Extract standardized 128 × 130 log-Mel spectrogram audio features from raw recordings.',
  'Train a 4-block 2D Convolutional Neural Network on the curated GTZAN dataset.',
  'Classify audio into one of ten genres with calibrated softmax probabilities.',
  'Provide interactive waveform, spectrogram, and prediction probability visualizations.',
  'Maintain reproducible SQLite history and transparent evaluation reporting.',
];

const LIMITATIONS = [
  {
    title: 'Exact Duplicates & Leakage Risk',
    detail: 'GTZAN famously contains repeated recordings across tracks. Excluding 14 exact duplicates leaves 986 unique tracks and prevents train/test leakage.',
  },
  {
    title: 'Label Ambiguity & Era Bias',
    detail: 'Several recordings blend characteristics of Rock, Blues, Pop, and Country. Because songs come predominantly from late-20th-century Western releases, modern subgenres may misclassify.',
  },
  {
    title: '30-Second Window Scope',
    detail: 'GTZAN clips capture only 30 seconds of a song. Multi-movement compositions or tracks with long ambient intros can exhibit shifting genre cues over time.',
  },
  {
    title: 'Single-Label Softmax Assumption',
    detail: 'A softmax classifier assigns one primary genre label, even though real-world tracks frequently span multiple musical styles simultaneously.',
  },
];

const FUTURE_WORK = [
  'Multi-label genre tagging and hybrid subgenre classification.',
  'Integration of larger modern datasets such as FMA (Free Music Archive) and MTG-Jamendo.',
  'PostgreSQL migration with cloud object storage for collaborative team workspaces.',
  'Audio embedding similarity search ("Find acoustically similar tracks").',
  'Transfer learning with pretrained audio transformers (AST / CLAP) benchmarked against the 4-block 2D CNN.',
];

export function AboutPage() {
  return (
    <div className="max-w-5xl mx-auto px-6 sm:px-8 lg:px-10 py-10 space-y-12">
      <div className="border-b border-[var(--border-subtle)] pb-8">
        <p className="text-xs font-medium text-[var(--accent-primary)] mb-2">Project Documentation</p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--text-primary)]">
          SONIC AI — Music Genre Classification Using Deep Learning
        </h1>
        <p className="mt-4 text-base text-[var(--text-secondary)] leading-relaxed max-w-3xl">
          Music libraries contain large collections of audio recordings that require organization and categorization. Manually identifying music genres is time-consuming and subjective. SONIC AI explores automated music genre classification using Mel-spectrogram features and a Convolutional Neural Network.
        </p>
      </div>

      {/* Objectives */}
      <section className="space-y-4">
        <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">Project Objectives</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {OBJECTIVES.map((obj, idx) => (
            <div
              key={obj}
              className="flex items-start gap-3.5 p-5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)]"
            >
              <span className="font-mono text-xs tabular-nums text-[var(--accent-secondary)] mt-0.5 shrink-0">
                0{idx + 1}
              </span>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{obj}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Dataset & Limitations */}
      <section className="space-y-5 pt-4 border-t border-[var(--border-subtle)]">
        <div>
          <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">
            Dataset: GTZAN Music Genre Collection
          </h2>
          <p className="mt-2 text-sm text-[var(--text-secondary)] leading-relaxed max-w-3xl">
            Curated originally by Tzanetakis and Cook, GTZAN comprises 1,000 thirty-second audio excerpts distributed evenly across 10 genres (Blues, Classical, Country, Disco, Hip-Hop, Jazz, Metal, Pop, Reggae, and Rock). After removing 14 exact duplicate audio files, 986 unique tracks yield 9,860 three-second spectrogram segments at 22,050 Hz.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {LIMITATIONS.map((item) => (
            <div key={item.title} className="p-5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)]">
              <h3 className="font-display text-sm font-semibold text-[var(--text-primary)]">{item.title}</h3>
              <p className="mt-2 text-sm text-[var(--text-secondary)] leading-relaxed">{item.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Methodology & Technology */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-4 border-t border-[var(--border-subtle)]">
        <div className="space-y-3">
          <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">Methodology</h2>
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            Each audio file is converted to mono at 22,050 Hz, sliced into fixed 3-second segments, and mapped to a 128-bin log-Mel spectrogram (130 time frames). Normalization uses saved training statistics so inference matches training strictly without data leakage.
          </p>
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            A 4-block 2D CNN extracts hierarchical acoustic patterns (transients, timbre, harmonic bands, rhythmic cadence) followed by Global Average Pooling, a Dense projection, and a 10-class Softmax output. Predictions across segments are averaged for robust track-level classification.
          </p>
        </div>
        <div className="space-y-3">
          <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">Technology Stack</h2>
          <dl className="divide-y divide-[var(--border-subtle)] text-sm">
            {[
              ['ML & Audio', 'Python, TensorFlow, Keras, Librosa, SoundFile, NumPy, Scikit-learn'],
              ['API & Backend', 'FastAPI, Pydantic, REST API, SQLite (PostgreSQL-ready)'],
              ['Frontend', 'React, TypeScript, Vite, Tailwind CSS, Recharts, Framer Motion'],
              ['Verification', 'Strict upload checks, safe temp cleanup, honest disconnected state'],
            ].map(([label, value]) => (
              <div key={label} className="py-3 flex flex-col sm:flex-row sm:justify-between gap-1">
                <dt className="font-medium text-[var(--text-primary)] shrink-0">{label}</dt>
                <dd className="text-[var(--text-secondary)] sm:text-right">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Future Improvements */}
      <section className="space-y-4 pt-4 border-t border-[var(--border-subtle)]">
        <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">Future Improvements</h2>
        <ul className="space-y-2.5 text-sm text-[var(--text-secondary)]">
          {FUTURE_WORK.map((item) => (
            <li key={item} className="flex items-start gap-3">
              <span className="mt-2 w-1.5 h-1.5 rounded-full bg-[var(--accent-primary)] shrink-0" aria-hidden="true" />
              <span className="leading-relaxed">{item}</span>
            </li>
          ))}
        </ul>
      </section>

      <div className="pt-4">
        <Link
          to="/analyze"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white sonic-gradient-bg hover:opacity-90 transition-opacity"
        >
          Go to Music Analyzer
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
}
