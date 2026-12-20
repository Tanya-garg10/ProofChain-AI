import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import { verifyEligibilityDeterministic } from './src/lib/engine/index.ts';
import { runGeminiAdvisoryCheck } from './src/lib/engine/geminiAssistant.ts';
import { ContextWarRequestSchema } from './src/lib/validation/schemas.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.use(express.json({ limit: '2mb' }));

// Public API CORS (no cookies/credentials required)
app.use('/api', (_req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (_req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

// Malformed JSON error handler
app.use((err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (err instanceof SyntaxError && 'status' in err && (err as { status: number }).status === 400) {
    res.status(400).json({
      error: 'Invalid JSON request body.',
    });
    return;
  }
  next(err);
});

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'ProofChain AI',
    geminiConfigured: Boolean(
      process.env.GEMINI_API_KEY &&
        process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY' &&
        process.env.GEMINI_API_KEY.trim().length >= 10
    ),
  });
});

/**
 * STRICT Context War API endpoint.
 * Returns ONLY: { case_id, decision, evidence }
 */
app.post('/api/context-war', (req, res) => {
  try {
    const parsed = ContextWarRequestSchema.parse(req.body);
    const result = verifyEligibilityDeterministic(parsed);

    // Explicitly send strictly the 3 required keys only
    res.status(200).json({
      case_id: result.response.case_id,
      decision: result.response.decision,
      evidence: result.response.evidence,
    });
  } catch (err) {
    if (err instanceof z.ZodError) {
      res.status(400).json({
        error: 'Request validation failed.',
        details: err.issues.map((issue) => ({
          path: issue.path.join('.') || 'root',
          message: issue.message,
        })),
      });
      return;
    }

    console.error('Error in POST /api/context-war:', err);
    res.status(500).json({
      error: 'Internal verification error.',
    });
  }
});

/**
 * Rich analysis endpoint for the ProofChain AI UI playground & evidence explorer.
 * Preserves exact `response` object alongside full `trace` audit metadata.
 */
app.post('/api/context-war/analyze', async (req, res) => {
  try {
    const useGemini = Boolean(req.body && typeof req.body === 'object' && req.body.use_gemini === true);
    const sanitizedBody = {
      case_id: req.body?.case_id,
      question: req.body?.question,
      documents: req.body?.documents,
    };

    const parsed = ContextWarRequestSchema.parse(sanitizedBody);
    const result = verifyEligibilityDeterministic(parsed);

    if (useGemini) {
      const advisory = await runGeminiAdvisoryCheck(parsed.question, parsed.documents);
      if (advisory.used) {
        result.trace.engineMode = 'hybrid_gemini_verified';
        result.trace.geminiNote = advisory.note;
      } else if (advisory.note) {
        result.trace.geminiNote = advisory.note;
      }
    }

    res.status(200).json(result);
  } catch (err) {
    if (err instanceof z.ZodError) {
      res.status(400).json({
        error: 'Request validation failed.',
        details: err.issues.map((issue) => ({
          path: issue.path.join('.') || 'root',
          message: issue.message,
        })),
      });
      return;
    }

    console.error('Error in POST /api/context-war/analyze:', err);
    res.status(500).json({
      error: 'Internal analysis error.',
    });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, '.');
    const candidateDist = path.resolve(process.cwd(), 'dist');
    const staticRoot = distPath.endsWith('dist') ? distPath : candidateDist;

    app.use(express.static(staticRoot));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(staticRoot, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ProofChain AI server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
