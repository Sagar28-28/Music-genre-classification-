import { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';

interface WaveformVisualizerProps {
  peaks: number[];
  progress?: number;
  height?: number;
  onSeek?: (ratio: number) => void;
}

export function WaveformVisualizer({
  peaks,
  progress = 0,
  height = 104,
  onSeek,
}: WaveformVisualizerProps) {
  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!onSeek) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    onSeek(ratio);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!onSeek) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      onSeek(Math.min(1, progress + 0.05));
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      onSeek(Math.max(0, progress - 0.05));
    } else if (e.key === 'Home') {
      e.preventDefault();
      onSeek(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      onSeek(1);
    }
  };

  return (
    <div
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      role={onSeek ? 'slider' : undefined}
      aria-label={onSeek ? 'Audio waveform seek position' : 'Audio waveform'}
      aria-valuemin={onSeek ? 0 : undefined}
      aria-valuemax={onSeek ? 100 : undefined}
      aria-valuenow={onSeek ? Math.round(progress * 100) : undefined}
      tabIndex={onSeek ? 0 : undefined}
      className={`w-full rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] px-3 py-3 flex items-center gap-[2px] overflow-hidden ${
        onSeek ? 'cursor-pointer' : ''
      }`}
      style={{ height }}
    >
      {peaks.map((peak, idx) => {
        const ratio = idx / Math.max(1, peaks.length - 1);
        const isPlayed = ratio <= progress;
        const barHeight = Math.max(6, Math.round(peak * (height - 28)));
        return (
          <div
            key={idx}
            className="flex-1 rounded-full transition-colors duration-100"
            style={{
              height: `${barHeight}px`,
              background: isPlayed
                ? 'linear-gradient(180deg, var(--accent-secondary) 0%, var(--accent-primary) 100%)'
                : 'rgba(146, 152, 176, 0.34)',
            }}
          />
        );
      })}
    </div>
  );
}

interface SpectrogramVisualizerProps {
  matrix: number[][];
  scale: 'sonic' | 'inferno' | 'cyan';
  durationSeconds: number;
}

function mapColor(val: number, scale: 'sonic' | 'inferno' | 'cyan'): [number, number, number] {
  const v = Math.max(0, Math.min(1, val));
  if (scale === 'cyan') {
    const r = Math.round(8 + v * 50);
    const g = Math.round(14 + Math.pow(v, 0.9) * 205);
    const b = Math.round(30 + Math.pow(v, 0.72) * 225);
    return [r, g, b];
  }
  if (scale === 'inferno') {
    if (v < 0.35) {
      const t = v / 0.35;
      return [Math.round(12 + t * 92), Math.round(8 + t * 20), Math.round(28 + t * 88)];
    }
    if (v < 0.7) {
      const t = (v - 0.35) / 0.35;
      return [Math.round(104 + t * 130), Math.round(28 + t * 80), Math.round(116 - t * 68)];
    }
    const t = (v - 0.7) / 0.3;
    return [Math.round(234 + t * 21), Math.round(108 + t * 140), Math.round(48 + t * 140)];
  }
  // Sonic violet -> electric purple -> cyan
  if (v < 0.4) {
    const t = v / 0.4;
    return [Math.round(10 + t * 72), Math.round(12 + t * 34), Math.round(26 + t * 124)];
  }
  if (v < 0.75) {
    const t = (v - 0.4) / 0.35;
    return [Math.round(82 + t * 73), Math.round(46 + t * 77), Math.round(150 + t * 105)];
  }
  const t = (v - 0.75) / 0.25;
  return [Math.round(155 - t * 98), Math.round(123 + t * 90), 255];
}

export function SpectrogramVisualizer({
  matrix,
  scale,
  durationSeconds,
}: SpectrogramVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || matrix.length === 0) return;
    const rows = matrix.length;
    const cols = matrix[0]?.length ?? 0;
    if (cols === 0) return;

    canvas.width = cols;
    canvas.height = rows;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const imageData = ctx.createImageData(cols, rows);
    for (let m = 0; m < rows; m++) {
      // Flip vertically so higher frequencies appear at top
      const y = rows - 1 - m;
      for (let t = 0; t < cols; t++) {
        const [r, g, b] = mapColor(matrix[m][t], scale);
        const idx = (y * cols + t) * 4;
        imageData.data[idx] = r;
        imageData.data[idx + 1] = g;
        imageData.data[idx + 2] = b;
        imageData.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(imageData, 0, 0);
  }, [matrix, scale]);

  const halfTime = (durationSeconds / 2).toFixed(1);
  const fullTime = durationSeconds.toFixed(1);

  return (
    <div className="space-y-2">
      <div className="relative rounded-xl overflow-hidden border border-[var(--border-subtle)] bg-[#080a12]">
        <canvas
          ref={canvasRef}
          className="w-full h-48 sm:h-56 block"
          style={{ imageRendering: 'auto' }}
        />
        <div className="pointer-events-none absolute inset-y-2 left-2 flex flex-col justify-between text-[10px] font-mono tabular-nums text-white/75 drop-shadow">
          <span>11 kHz</span>
          <span>2 kHz</span>
          <span>40 Hz</span>
        </div>
      </div>
      <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
        <span>0.0s</span>
        <span>{halfTime}s</span>
        <span>{fullTime}s</span>
      </div>
    </div>
  );
}

export function HeroWaveform() {
  const bars = 46;
  return (
    <div
      className="flex items-center justify-center gap-[5px] h-28 w-full max-w-2xl mx-auto px-2"
      aria-hidden="true"
    >
      {Array.from({ length: bars }).map((_, idx) => {
        const center = (bars - 1) / 2;
        const dist = Math.abs(idx - center) / center;
        const envelope = Math.max(0.18, Math.cos(dist * Math.PI * 0.48));
        const harmonic = 0.65 + 0.35 * Math.sin(idx * 0.65);
        const baseScale = Math.max(0.18, envelope * harmonic);
        return (
          <motion.span
            key={idx}
            className="flex-1 max-w-[6px] rounded-full h-full origin-center"
            style={{
              background:
                idx % 3 === 0
                  ? 'linear-gradient(180deg, var(--accent-secondary) 0%, var(--accent-primary) 100%)'
                  : 'linear-gradient(180deg, rgba(155,123,255,0.92) 0%, rgba(57,213,255,0.65) 100%)',
              opacity: 0.35 + envelope * 0.6,
            }}
            animate={{
              scaleY: [baseScale * 0.55, baseScale, baseScale * 0.42, baseScale * 0.85, baseScale * 0.55],
            }}
            transition={{
              duration: 2.8 + (idx % 5) * 0.35,
              repeat: Infinity,
              ease: 'easeInOut',
              delay: (idx % 9) * 0.09,
            }}
          />
        );
      })}
    </div>
  );
}
