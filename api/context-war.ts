import { z } from 'zod';
import { verifyEligibilityDeterministic } from '../src/lib/engine/index';
import { ContextWarRequestSchema } from '../src/lib/validation/schemas';

interface VercelRequestLike {
  method?: string;
  body?: unknown;
}

interface VercelResponseLike {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => VercelResponseLike;
  json: (payload: unknown) => void;
  end: () => void;
}

export default function handler(req: VercelRequestLike, res: VercelResponseLike) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed. Use POST /api/context-war.' });
    return;
  }

  try {
    const parsed = ContextWarRequestSchema.parse(req.body);
    const result = verifyEligibilityDeterministic(parsed);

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

    res.status(500).json({ error: 'Internal verification error.' });
  }
}
