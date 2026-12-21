import { useState } from 'react';
import { MEDIA_ASSETS, getGenreVisualSeed } from '../data/genreVisuals';
import type { GenreInfo } from '../types/sonic';

interface GenreArtworkProps {
  genre: GenreInfo;
  className?: string;
}

export function GenreArtwork({ genre, className = 'aspect-[4/3]' }: GenreArtworkProps) {
  const imageUrl = MEDIA_ASSETS.genreImages[genre.id];
  const [imgFailed, setImgFailed] = useState(false);

  if (imageUrl && !imgFailed) {
    return (
      <div className={`relative overflow-hidden bg-[#0c0f1d] ${className}`}>
        <img
          src={imageUrl}
          alt={`${genre.name} acoustic studio visual`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#080a12]/80 via-[#080a12]/20 to-transparent" />
      </div>
    );
  }

  // Bespoke acoustic harmonic SVG artwork for genres using procedural spectral visuals
  const seed = getGenreVisualSeed(genre.id);
  const barCount = 24;
  const gradId = `genre-grad-${genre.id}`;

  return (
    <div
      className={`relative overflow-hidden bg-[#0c0f1d] ${className}`}
      style={{
        background: `radial-gradient(120% 90% at 15% 15%, ${genre.accentHex}30 0%, transparent 55%), radial-gradient(100% 80% at 88% 85%, ${genre.secondaryHex}24 0%, transparent 60%), #0c0f1d`,
      }}
    >
      <svg
        viewBox="0 0 320 220"
        className="w-full h-full block transition-transform duration-500 group-hover:scale-105"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={genre.accentHex} stopOpacity="0.95" />
            <stop offset="100%" stopColor={genre.secondaryHex} stopOpacity="0.65" />
          </linearGradient>
        </defs>

        {/* Subtle concentric acoustic rings */}
        <circle cx="242" cy="64" r="46" stroke={genre.accentHex} strokeOpacity="0.16" strokeWidth="1" fill="none" />
        <circle cx="242" cy="64" r="78" stroke={genre.secondaryHex} strokeOpacity="0.12" strokeWidth="1" fill="none" />
        <circle cx="242" cy="64" r="112" stroke="#ffffff" strokeOpacity="0.06" strokeWidth="1" fill="none" />

        {/* Harmonic waveform curve */}
        <path
          d={Array.from({ length: 33 })
            .map((_, i) => {
              const x = i * 10;
              const phase = (seed % 11) * 0.4 + i * 0.34;
              const y = 112 + Math.sin(phase) * (24 + (i % 4) * 5) * Math.sin((i / 32) * Math.PI);
              return `${i === 0 ? 'M' : 'L'} ${x} ${y.toFixed(1)}`;
            })
            .join(' ')}
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth="2"
          strokeOpacity="0.7"
        />

        {/* Spectral frequency bars */}
        {Array.from({ length: barCount }).map((_, idx) => {
          const h = 18 + Math.round(Math.abs(Math.sin((idx + seed) * 0.52)) * 58);
          const x = 22 + idx * 11.6;
          return (
            <rect
              key={idx}
              x={x}
              y={192 - h}
              width="5"
              height={h}
              rx="2.5"
              fill={`url(#${gradId})`}
              fillOpacity={0.28 + (idx % 3) * 0.16}
            />
          );
        })}
      </svg>
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#080a12]/70 via-transparent to-transparent" />
    </div>
  );
}
