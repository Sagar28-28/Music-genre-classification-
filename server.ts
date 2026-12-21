import cors from 'cors';
import crypto from 'crypto';
import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import multer from 'multer';
import { DatabaseSync } from 'node:sqlite';
import path from 'path';
import { fileURLToPath } from 'url';
import { DATASET_SUMMARY, GTZAN_GENRES } from './server/genres.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname);

const PORT = Number(process.env.PORT || 3000);
const NODE_ENV = process.env.NODE_ENV || 'development';
const MAX_UPLOAD_MB = Math.max(1, Math.min(100, Number(process.env.MAX_UPLOAD_MB || 25)));
const MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024;
const ALLOWED_EXTENSIONS = new Set(['.wav', '.mp3', '.flac', '.ogg']);
const ALLOWED_MIME_PREFIXES = ['audio/', 'application/ogg', 'application/octet-stream'];

function resolveSafePath(relativeOrAbs: string, baseDir: string): string | null {
  const resolved = path.resolve(baseDir, relativeOrAbs);
  if (resolved === baseDir || resolved.startsWith(baseDir + path.sep)) {
    return resolved;
  }
  return null;
}

const MODEL_REL_PATH = process.env.MODEL_PATH || 'models/music_genre_cnn.keras';
const METRICS_REL_PATH = process.env.METRICS_PATH || 'outputs/metrics/evaluation.json';
const DB_REL_PATH = process.env.DATABASE_PATH || 'data/sonic_ai.sqlite';
const FASTAPI_URL = normalizeFastApiUrl(process.env.FASTAPI_URL || '');

function normalizeFastApiUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return '';
    }
    return parsed.origin + parsed.pathname.replace(/\/+$/, '');
  } catch {
    return '';
  }
}

const dbPath = resolveSafePath(DB_REL_PATH, ROOT_DIR) || path.join(ROOT_DIR, 'data', 'sonic_ai.sqlite');
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

const db = new DatabaseSync(dbPath);
db.exec(`
  CREATE TABLE IF NOT EXISTS analysis_history (
    id TEXT PRIMARY KEY,
    filename TEXT NOT NULL,
    file_size_bytes INTEGER NOT NULL,
    predicted_genre TEXT NOT NULL,
    confidence REAL NOT NULL,
    probabilities_json TEXT NOT NULL,
    audio_duration_seconds REAL,
    analysis_duration_ms INTEGER,
    model_source TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_analysis_history_created_at ON analysis_history(created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_analysis_history_genre ON analysis_history(predicted_genre);
`);

interface HistoryRow {
  id: string;
  filename: string;
  file_size_bytes: number;
  predicted_genre: string;
  confidence: number;
  probabilities_json: string;
  audio_duration_seconds: number | null;
  analysis_duration_ms: number | null;
  model_source: string;
  created_at: string;
}

function serializeHistory(row: HistoryRow) {
  let probabilities: Record<string, number> = {};
  try {
    const parsed = JSON.parse(row.probabilities_json);
    if (parsed && typeof parsed === 'object') {
      probabilities = parsed as Record<string, number>;
    }
  } catch {
    probabilities = {};
  }
  return {
    id: row.id,
    filename: row.filename,
    file_size_bytes: row.file_size_bytes,
    predicted_genre: row.predicted_genre,
    confidence: row.confidence,
    probabilities,
    audio_duration_seconds: row.audio_duration_seconds,
    analysis_duration_ms: row.analysis_duration_ms,
    model_source: row.model_source,
    created_at: row.created_at,
  };
}

function findLocalModelFile(): string | null {
  const configured = resolveSafePath(MODEL_REL_PATH, ROOT_DIR);
  if (configured && fs.existsSync(configured) && fs.statSync(configured).isFile()) {
    return configured;
  }
  const modelsDir = path.join(ROOT_DIR, 'models');
  if (!fs.existsSync(modelsDir)) return null;
  const entries = fs.readdirSync(modelsDir);
  const match = entries.find((file) => /\.(keras|h5)$/i.test(file));
  if (!match) return null;
  const safeMatch = resolveSafePath(path.join('models', match), ROOT_DIR);
  return safeMatch && fs.existsSync(safeMatch) ? safeMatch : null;
}

function loadLocalMetrics(): Record<string, unknown> | null {
  const metricsPath = resolveSafePath(METRICS_REL_PATH, ROOT_DIR);
  if (!metricsPath || !fs.existsSync(metricsPath)) return null;
  try {
    const content = fs.readFileSync(metricsPath, 'utf-8');
    const parsed = JSON.parse(content);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

async function fetchFastApiJson(endpoint: string, timeoutMs = 4000): Promise<Record<string, unknown> | null> {
  if (!FASTAPI_URL) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${FASTAPI_URL}${endpoint}`, { signal: controller.signal });
    if (!response.ok) return null;
    const data = await response.json();
    return data && typeof data === 'object' ? (data as Record<string, unknown>) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function getAllowedOrigins(): Set<string> {
  const configured = (process.env.ALLOWED_ORIGINS || 'http://localhost:3000,http://127.0.0.1:3000')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  if (process.env.APP_URL) {
    configured.push(process.env.APP_URL.trim().replace(/\/+$/, ''));
  }
  return new Set(configured);
}

const allowedOrigins = getAllowedOrigins();

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.has(origin)) {
        callback(null, true);
        return;
      }
      callback(null, false);
    },
    methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
  }),
);

app.use(express.json({ limit: '1mb' }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const mimeOk = !file.mimetype || ALLOWED_MIME_PREFIXES.some((prefix) => file.mimetype.toLowerCase().startsWith(prefix));
    if (!ALLOWED_EXTENSIONS.has(ext) || !mimeOk) {
      cb(new Error(`Unsupported audio format. Allowed formats: WAV, MP3, FLAC, OGG.`));
      return;
    }
    cb(null, true);
  },
});

app.get('/api/health', async (_req, res) => {
  const localModel = findLocalModelFile();
  const fastApiHealth = await fetchFastApiJson('/api/health', 2500);
  const fastApiConnected = Boolean(fastApiHealth);
  const fastApiModelLoaded = Boolean(fastApiHealth?.model_loaded);

  res.json({
    status: 'ok',
    service: 'SONIC AI API',
    runtime: 'express-node',
    database: 'sqlite',
    database_ready: true,
    fastapi_configured: Boolean(FASTAPI_URL),
    fastapi_connected: fastApiConnected,
    model_file_present: Boolean(localModel),
    model_loaded: fastApiModelLoaded,
    model_connected: fastApiModelLoaded,
    expected_model_path: MODEL_REL_PATH,
    max_upload_mb: MAX_UPLOAD_MB,
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/model/info', async (_req, res) => {
  const remote = await fetchFastApiJson('/api/model/info', 3000);
  if (remote) {
    res.json({
      ...remote,
      proxy_source: 'fastapi',
    });
    return;
  }

  const localModel = findLocalModelFile();
  res.json({
    architecture: '4-block 2D CNN',
    framework: 'TensorFlow / Keras',
    dataset: 'GTZAN',
    input_shape: [128, 130, 1],
    input_description: '128 × 130 Mel-spectrogram',
    sample_rate_hz: 22050,
    segment_duration_seconds: 3,
    classes: GTZAN_GENRES.map((g) => g.id),
    num_classes: GTZAN_GENRES.length,
    unique_tracks: DATASET_SUMMARY.uniqueTracks,
    total_segments: DATASET_SUMMARY.extractedSegments,
    model_path: MODEL_REL_PATH,
    model_file_present: Boolean(localModel),
    model_loaded: false,
    connected: false,
    status_message: localModel
      ? 'Model file found on disk, but the Python TensorFlow/FastAPI inference service is not connected.'
      : 'Machine learning model not connected. Place music_genre_cnn.keras in models/ and start the FastAPI inference service.',
    layers: [
      { name: 'Input Audio', detail: '22,050 Hz mono waveform (3s segments)' },
      { name: 'Audio Preprocessing', detail: 'Resampling, peak normalization & framing' },
      { name: 'Mel-Spectrogram', detail: '128 Mel bins × 130 frames (log-dB scaled)' },
      { name: 'Convolutional Block 1', detail: 'Conv2D(32, 3×3) + BatchNorm + ReLU + MaxPool + Dropout' },
      { name: 'Convolutional Block 2', detail: 'Conv2D(64, 3×3) + BatchNorm + ReLU + MaxPool + Dropout' },
      { name: 'Convolutional Block 3', detail: 'Conv2D(128, 3×3) + BatchNorm + ReLU + MaxPool + Dropout' },
      { name: 'Convolutional Block 4', detail: 'Conv2D(256, 3×3) + BatchNorm + ReLU + MaxPool + Dropout' },
      { name: 'Global Average Pooling', detail: 'Spatial feature map aggregation (256-dim vector)' },
      { name: 'Dense Layer', detail: 'Fully connected representation + Dropout' },
      { name: 'Softmax Output', detail: '10-class probability distribution' },
      { name: 'Predicted Music Genre', detail: 'Argmax genre label with confidence score' },
    ],
  });
});

app.get('/api/model/metrics', async (_req, res) => {
  const remote = await fetchFastApiJson('/api/model/metrics', 3500);
  if (remote) {
    res.json(remote);
    return;
  }

  const localMetrics = loadLocalMetrics();
  if (localMetrics) {
    res.json({
      available: true,
      source: 'local_file',
      ...localMetrics,
    });
    return;
  }

  res.json({
    available: false,
    message: 'Evaluation results not available',
    detail:
      'No verified evaluation file was found at outputs/metrics/evaluation.json and no FastAPI backend is connected. Export real metrics after training the 4-block 2D CNN on GTZAN.',
  });
});

app.get('/api/genres', (_req, res) => {
  res.json({
    dataset: DATASET_SUMMARY,
    genres: GTZAN_GENRES,
  });
});

function isValidAudioSignature(buffer: Buffer, ext: string): boolean {
  if (buffer.length < 12) return false;
  if (ext === '.wav') {
    return (
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WAVE'
    );
  }
  if (ext === '.flac') {
    return buffer.subarray(0, 4).toString('ascii') === 'fLaC';
  }
  if (ext === '.ogg') {
    return buffer.subarray(0, 4).toString('ascii') === 'OggS';
  }
  if (ext === '.mp3') {
    if (buffer.subarray(0, 3).toString('ascii') === 'ID3') return true;
    // MPEG audio frame sync: 11 set bits (0xFF followed by 0xE0..0xFF)
    return buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0;
  }
  return false;
}

app.post('/api/predict', (req, res) => {
  upload.single('file')(req, res, async (uploadErr: unknown) => {
    if (uploadErr) {
      const msg =
        uploadErr instanceof multer.MulterError && uploadErr.code === 'LIMIT_FILE_SIZE'
          ? `File exceeds the ${MAX_UPLOAD_MB} MB upload limit.`
          : uploadErr instanceof Error
            ? uploadErr.message
            : 'Invalid audio upload.';
      res.status(400).json({ success: false, error: msg });
      return;
    }

    const file = req.file;
    if (!file) {
      res.status(400).json({ success: false, error: 'Please upload an audio file (WAV, MP3, FLAC, or OGG).' });
      return;
    }

    const rawBaseName = (file.originalname || '').replace(/\\/g, '/').split('/').pop() || 'upload';
    const ext = path.extname(rawBaseName).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      res.status(400).json({ success: false, error: 'Unsupported file extension. Allowed: WAV, MP3, FLAC, OGG.' });
      return;
    }

    if (!file.buffer || file.buffer.length === 0) {
      res.status(400).json({ success: false, error: 'Uploaded audio file is empty.' });
      return;
    }

    if (!isValidAudioSignature(file.buffer, ext)) {
      res.status(400).json({
        success: false,
        error: `Invalid or corrupted ${ext.slice(1).toUpperCase()} audio header.`,
      });
      return;
    }

    const fastApiHealth = await fetchFastApiJson('/api/health', 2500);
    const isReadyModelService = Boolean(
      fastApiHealth &&
        fastApiHealth.status === 'ok' &&
        fastApiHealth.model_loaded === true,
    );

    if (!FASTAPI_URL || !isReadyModelService) {
      const localModel = findLocalModelFile();
      const detail = !localModel
        ? 'No trained model file was found at models/music_genre_cnn.keras, and no live FastAPI CNN service is connected. Add your trained model artifact and start the Python FastAPI backend to enable real genre predictions.'
        : !FASTAPI_URL
          ? 'Found a model file in models/, but FASTAPI_URL is not configured. Start the Python FastAPI backend and set FASTAPI_URL to connect.'
          : 'The configured FastAPI inference service is unreachable or does not have models/music_genre_cnn.keras loaded.';
      res.status(503).json({
        success: false,
        connected: false,
        error: 'Machine learning model not connected. Please configure the model backend.',
        detail,
      });
      return;
    }

    const startedAt = Date.now();
    try {
      const formData = new FormData();
      const safeFilename = path.basename(rawBaseName).replace(/[^a-zA-Z0-9._-]/g, '_') || `upload${ext}`;
      const blob = new Blob([new Uint8Array(file.buffer)], { type: file.mimetype || 'application/octet-stream' });
      formData.append('file', blob, safeFilename);

      const durationRaw = typeof req.body?.duration_seconds === 'string' ? Number(req.body.duration_seconds) : NaN;
      const clientDuration =
        Number.isFinite(durationRaw) && durationRaw > 0 && durationRaw < 86400 ? durationRaw : null;

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 30000);
      const upstream = await fetch(`${FASTAPI_URL}/api/predict`, {
        method: 'POST',
        body: formData,
        signal: controller.signal,
      }).finally(() => clearTimeout(timeout));

      const data = (await upstream.json().catch(() => null)) as Record<string, unknown> | null;
      if (!upstream.ok || !data || data.success !== true) {
        const upstreamError =
          upstream.status === 401 || upstream.status === 403 || upstream.status === 503
            ? 'Machine learning model not connected. Please configure the model backend.'
            : typeof data?.error === 'string'
              ? data.error
              : typeof data?.detail === 'string'
                ? data.detail
                : 'Machine learning model not connected. Please configure the model backend.';
        res.status(upstream.status === 401 || upstream.status === 403 ? 503 : upstream.status >= 400 ? upstream.status : 503).json({
          success: false,
          connected: false,
          error: upstreamError,
        });
        return;
      }

      const elapsedMs =
        typeof data.analysis_duration_ms === 'number' ? data.analysis_duration_ms : Date.now() - startedAt;
      const predictedGenre = String(data.predicted_genre || '');
      const confidence = Number(data.confidence ?? 0);
      const probabilities =
        data.probabilities && typeof data.probabilities === 'object'
          ? (data.probabilities as Record<string, number>)
          : {};
      const audioDuration =
        typeof data.audio_duration_seconds === 'number' ? data.audio_duration_seconds : clientDuration;

      const id =
        typeof data.id === 'string' && data.id.trim().length > 0 ? data.id : crypto.randomUUID();
      const createdAt =
        typeof data.created_at === 'string' && data.created_at.trim().length > 0
          ? data.created_at
          : new Date().toISOString();

      db.prepare(`
        INSERT OR REPLACE INTO analysis_history
          (id, filename, file_size_bytes, predicted_genre, confidence, probabilities_json, audio_duration_seconds, analysis_duration_ms, model_source, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id,
        safeFilename,
        file.size,
        predictedGenre,
        confidence,
        JSON.stringify(probabilities),
        audioDuration,
        elapsedMs,
        'cnn-fastapi',
        createdAt,
      );

      res.json({
        success: true,
        id,
        filename: safeFilename,
        file_size_bytes: file.size,
        predicted_genre: predictedGenre,
        confidence,
        probabilities,
        audio_duration_seconds: audioDuration,
        analysis_duration_ms: elapsedMs,
        created_at: createdAt,
      });
    } catch {
      res.status(503).json({
        success: false,
        connected: false,
        error: 'Machine learning model not connected. Please configure the model backend.',
        detail: 'Unable to reach the configured FastAPI inference service.',
      });
    }
  });
});

app.get('/api/history', (req, res) => {
  const genreFilter = typeof req.query.genre === 'string' ? req.query.genre.trim().toLowerCase() : '';
  const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
  const sortParam = typeof req.query.sort === 'string' ? req.query.sort : 'desc';
  const orderSql = sortParam === 'asc' ? 'ASC' : 'DESC';

  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (genreFilter && genreFilter !== 'all') {
    conditions.push('LOWER(predicted_genre) = ?');
    params.push(genreFilter);
  }
  if (search) {
    conditions.push('(LOWER(filename) LIKE ? OR LOWER(predicted_genre) LIKE ? OR LOWER(id) LIKE ?)');
    const pattern = `%${search}%`;
    params.push(pattern, pattern, pattern);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = db
    .prepare(`SELECT * FROM analysis_history ${whereClause} ORDER BY created_at ${orderSql}`)
    .all(...params) as unknown as HistoryRow[];

  res.json({
    total: rows.length,
    items: rows.map(serializeHistory),
  });
});

app.get('/api/history/:id', (req, res) => {
  const id = String(req.params.id || '').trim();
  if (!id || id.length > 128) {
    res.status(400).json({ error: 'Invalid analysis ID.' });
    return;
  }
  const row = db
    .prepare('SELECT * FROM analysis_history WHERE id = ?')
    .get(id) as unknown as HistoryRow | undefined;
  if (!row) {
    res.status(404).json({ error: 'Analysis record not found.' });
    return;
  }
  res.json(serializeHistory(row));
});

app.delete('/api/history/:id', (req, res) => {
  const id = String(req.params.id || '').trim();
  if (!id || id.length > 128) {
    res.status(400).json({ error: 'Invalid analysis ID.' });
    return;
  }
  const result = db.prepare('DELETE FROM analysis_history WHERE id = ?').run(id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Analysis record not found.' });
    return;
  }
  res.json({ success: true, deleted_id: id });
});

app.delete('/api/history', (_req, res) => {
  const result = db.prepare('DELETE FROM analysis_history').run();
  res.json({ success: true, deleted_count: result.changes });
});

// Unknown API route handler
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

async function startServer() {
  if (NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SONIC AI server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SONIC AI server:', err);
  process.exit(1);
});
