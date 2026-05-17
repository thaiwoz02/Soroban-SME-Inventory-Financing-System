import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { router } from './routes/index';
import { errorMiddleware } from './middleware/error.middleware';

const app = express();
const PORT = process.env['PORT'] ?? 4000;

// ─── Security middleware ──────────────────────────────────────────────────────
app.use(helmet());
app.use(
  cors({
    origin: process.env['CORS_ORIGIN'] ?? 'http://localhost:3000',
    credentials: true,
  })
);

// ─── Body parsing ─────────────────────────────────────────────────────────────
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true }));

// ─── Health check ─────────────────────────────────────────────────────────────
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ─── API routes ───────────────────────────────────────────────────────────────
app.use('/api', router);

// ─── Global error handler ─────────────────────────────────────────────────────
app.use(errorMiddleware);

app.listen(PORT, () => {
  console.log(`[server] Running on http://localhost:${PORT}`);
});

export default app;
