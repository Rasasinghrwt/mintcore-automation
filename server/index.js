import 'dotenv/config';
import express from 'express';
import cors from 'cors';

const app = express();
const PORT = Number(process.env.PORT || 8787);

const allowedOrigins = (process.env.ALLOWED_ORIGINS || 'http://localhost:5173')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error('Origin not allowed by CORS'));
      }
    },
  })
);

app.use(express.json({ limit: '256kb' }));

// Basic in-memory rate limiter (60 req / min per IP)
const rateBuckets = new Map();
const WINDOW_MS = 60_000;
const MAX_REQUESTS = 60;

function rateLimit(req, res, next) {
  const key = req.ip || 'unknown';
  const now = Date.now();
  const entry = rateBuckets.get(key) || { count: 0, resetAt: now + WINDOW_MS };
  if (now > entry.resetAt) {
    entry.count = 0;
    entry.resetAt = now + WINDOW_MS;
  }
  entry.count += 1;
  rateBuckets.set(key, entry);

  if (entry.count > MAX_REQUESTS) {
    return res.status(429).json({ error: 'Rate limit exceeded. Try again shortly.' });
  }
  next();
}

function checkAccessToken(req, res, next) {
  const expected = process.env.APP_ACCESS_TOKEN?.trim();
  if (!expected) return next();

  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (token !== expected) {
    return res.status(401).json({ error: 'Unauthorized: invalid APP_ACCESS_TOKEN' });
  }
  next();
}

app.get('/api/health', checkAccessToken, (_req, res) => {
  res.json({
    status: 'ok',
    provider: process.env.AI_PROVIDER || 'unconfigured',
    configured: Boolean(process.env.AI_API_KEY && process.env.AI_MODEL),
  });
});

app.post('/api/ai', rateLimit, checkAccessToken, async (req, res) => {
  const { messages, system } = req.body || {};
  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: 'Request body must include non-empty messages array.' });
  }

  const provider = process.env.AI_PROVIDER?.trim();
  const apiKey = process.env.AI_API_KEY?.trim();
  const model = process.env.AI_MODEL?.trim();
  const endpoint = process.env.AI_ENDPOINT?.trim();

  if (!provider || !apiKey || !model) {
    return res.status(503).json({
      error:
        'Backend AI provider is not configured. Set AI_PROVIDER, AI_API_KEY, and AI_MODEL in server/.env.',
    });
  }

  try {
    // OpenAI-compatible chat completions proxy when AI_ENDPOINT is provided
    if (!endpoint) {
      return res.status(501).json({
        error: `Provider "${provider}" requires AI_ENDPOINT to be configured in server/.env.`,
      });
    }

    const upstreamMessages = system
      ? [{ role: 'system', content: String(system) }, ...messages]
      : messages;

    const upstreamRes = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: upstreamMessages,
      }),
    });

    const data = await upstreamRes.json().catch(() => ({}));
    if (!upstreamRes.ok) {
      return res.status(upstreamRes.status).json({
        error: data?.error?.message || `Upstream AI error (${upstreamRes.status})`,
      });
    }

    const reply = data?.choices?.[0]?.message?.content;
    if (typeof reply !== 'string' || !reply.trim()) {
      return res.status(502).json({ error: 'Upstream AI returned an empty response.' });
    }

    return res.json({ reply });
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Unexpected server proxy error',
    });
  }
});

app.listen(PORT, () => {
  console.log(`MINTCORE backend proxy listening on http://localhost:${PORT}`);
});
