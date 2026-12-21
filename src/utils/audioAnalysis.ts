import type { AudioSignalPreview } from '../types/sonic';

function fftReal(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  let j = 0;
  for (let i = 1; i < n; i++) {
    let bit = n >> 1;
    while (j & bit) {
      j ^= bit;
      bit >>= 1;
    }
    j ^= bit;
    if (i < j) {
      const tr = re[i];
      re[i] = re[j];
      re[j] = tr;
      const ti = im[i];
      im[i] = im[j];
      im[j] = ti;
    }
  }

  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1;
    const angle = (-2 * Math.PI) / len;
    const wStepRe = Math.cos(angle);
    const wStepIm = Math.sin(angle);
    for (let i = 0; i < n; i += len) {
      let wRe = 1;
      let wIm = 0;
      for (let k = 0; k < half; k++) {
        const uRe = re[i + k];
        const uIm = im[i + k];
        const vRe = re[i + k + half] * wRe - im[i + k + half] * wIm;
        const vIm = re[i + k + half] * wIm + im[i + k + half] * wRe;
        re[i + k] = uRe + vRe;
        im[i + k] = uIm + vIm;
        re[i + k + half] = uRe - vRe;
        im[i + k + half] = uIm - vIm;
        const nextRe = wRe * wStepRe - wIm * wStepIm;
        wIm = wRe * wStepIm + wIm * wStepRe;
        wRe = nextRe;
      }
    }
  }
}

function hzToMel(hz: number): number {
  return 2595 * Math.log10(1 + hz / 700);
}

function melToHz(mel: number): number {
  return 700 * (Math.pow(10, mel / 2595) - 1);
}

/**
 * Computes genuine client-side waveform envelope and log-Mel spectrogram preview
 * directly from the uploaded audio file using Web Audio API decoding and radix-2 FFT.
 * No values are fabricated.
 */
export async function computeAudioSignalPreview(file: File): Promise<AudioSignalPreview> {
  const arrayBuffer = await file.arrayBuffer();
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();

  try {
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
    const durationSeconds = audioBuffer.duration;
    const sampleRate = audioBuffer.sampleRate;
    const channels = audioBuffer.numberOfChannels;
    const length = audioBuffer.length;

    // Mix down to mono
    const mono = new Float32Array(length);
    for (let ch = 0; ch < channels; ch++) {
      const chData = audioBuffer.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        mono[i] += chData[i] / channels;
      }
    }

    // Compute waveform peaks (220 bars) + RMS / peak amplitude
    const peakCount = 220;
    const blockSize = Math.max(1, Math.floor(length / peakCount));
    const waveformPeaks: number[] = [];
    let sumSq = 0;
    let maxPeak = 0;

    for (let i = 0; i < length; i++) {
      const v = mono[i];
      sumSq += v * v;
      const absV = Math.abs(v);
      if (absV > maxPeak) maxPeak = absV;
    }

    for (let b = 0; b < peakCount; b++) {
      const start = b * blockSize;
      const end = Math.min(length, start + blockSize);
      let blockMax = 0;
      for (let i = start; i < end; i++) {
        const a = Math.abs(mono[i]);
        if (a > blockMax) blockMax = a;
      }
      waveformPeaks.push(blockMax);
    }

    // Compute real Mel-scaled spectrogram (64 mel bins x 130 time frames) for interactive visual inspection
    const nFft = 512;
    const halfFft = nFft / 2;
    const nMels = 64;
    const timeFrames = 130;

    const hann = new Float64Array(nFft);
    for (let i = 0; i < nFft; i++) {
      hann[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (nFft - 1)));
    }

    const minMel = hzToMel(40);
    const maxMel = hzToMel(Math.min(11025, sampleRate / 2));
    const melEdges = new Float64Array(nMels + 2);
    for (let i = 0; i < nMels + 2; i++) {
      melEdges[i] = melToHz(minMel + ((maxMel - minMel) * i) / (nMels + 1));
    }

    const binFreq = sampleRate / nFft;
    const melMatrix: { start: number; end: number; weights: Float64Array }[] = [];
    for (let m = 0; m < nMels; m++) {
      const fLeft = melEdges[m];
      const fCenter = melEdges[m + 1];
      const fRight = melEdges[m + 2];
      const start = Math.max(0, Math.floor(fLeft / binFreq));
      const end = Math.min(halfFft - 1, Math.ceil(fRight / binFreq));
      const weights = new Float64Array(Math.max(1, end - start + 1));
      for (let k = start; k <= end; k++) {
        const freq = k * binFreq;
        let w = 0;
        if (freq >= fLeft && freq <= fCenter && fCenter > fLeft) {
          w = (freq - fLeft) / (fCenter - fLeft);
        } else if (freq > fCenter && freq <= fRight && fRight > fCenter) {
          w = (fRight - freq) / (fRight - fCenter);
        }
        weights[k - start] = w;
      }
      melMatrix.push({ start, end, weights });
    }

    const spectrogram: number[][] = Array.from({ length: nMels }, () => new Array<number>(timeFrames).fill(0));
    const re = new Float64Array(nFft);
    const im = new Float64Array(nFft);
    const maxStart = Math.max(0, length - nFft);

    let maxDb = -120;
    let minDb = 0;

    for (let t = 0; t < timeFrames; t++) {
      const offset = timeFrames > 1 ? Math.floor((t / (timeFrames - 1)) * maxStart) : 0;
      for (let i = 0; i < nFft; i++) {
        const sample = offset + i < length ? mono[offset + i] : 0;
        re[i] = sample * hann[i];
        im[i] = 0;
      }
      fftReal(re, im);

      const magSq = new Float64Array(halfFft);
      for (let k = 0; k < halfFft; k++) {
        magSq[k] = re[k] * re[k] + im[k] * im[k];
      }

      for (let m = 0; m < nMels; m++) {
        const { start, end, weights } = melMatrix[m];
        let energy = 1e-10;
        for (let k = start; k <= end; k++) {
          energy += magSq[k] * weights[k - start];
        }
        const db = 10 * Math.log10(energy);
        spectrogram[m][t] = db;
        if (db > maxDb) maxDb = db;
        if (db < minDb) minDb = db;
      }
    }

    const dynamicFloor = Math.max(minDb, maxDb - 70);
    const span = Math.max(1, maxDb - dynamicFloor);
    for (let m = 0; m < nMels; m++) {
      for (let t = 0; t < timeFrames; t++) {
        const normalized = (spectrogram[m][t] - dynamicFloor) / span;
        spectrogram[m][t] = Math.max(0, Math.min(1, normalized));
      }
    }

    return {
      durationSeconds,
      sampleRate,
      channels,
      waveformPeaks,
      spectrogram,
      rmsEnergy: Math.sqrt(sumSq / Math.max(1, length)),
      peakAmplitude: maxPeak,
    };
  } finally {
    await ctx.close().catch(() => {});
  }
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDuration(seconds: number | null | undefined): string {
  if (!seconds || !Number.isFinite(seconds) || seconds <= 0) return '—';
  const total = Math.round(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatPercent(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return `${(value * 100).toFixed(digits)}%`;
}
