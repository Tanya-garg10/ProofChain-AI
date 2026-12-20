import type { ContextWarResponse } from '../../types/contextWar';
import { validateStrictResponse } from '../validation/schemas';

export function buildAndValidateStrictResponse(
  caseId: string,
  decision: ContextWarResponse['decision'],
  evidence: string[],
  validDocIds: Set<string>
): ContextWarResponse {
  // Sanitize evidence invariants defensively before strict Zod check
  const dedupedValid = [...new Set(evidence)].filter((id) => validDocIds.has(id)).slice(0, 5);

  const strictPayload: ContextWarResponse = {
    case_id: caseId,
    decision,
    evidence: dedupedValid,
  };

  const check = validateStrictResponse(strictPayload, validDocIds, caseId);
  if (!check.valid) {
    throw new Error(`Output validation failed: ${check.errors.join(' | ')}`);
  }

  return check.data;
}
