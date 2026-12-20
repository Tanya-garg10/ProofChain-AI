import type {
  ConflictRecord,
  EligibilityRequirement,
  RequirementField,
} from '../../types/contextWar';
import type { ResolvedFieldFacts } from './correctionResolver';

export function detectConflicts(
  policyConflict: ConflictRecord | null,
  requirements: EligibilityRequirement[],
  resolvedFacts: Map<RequirementField, ResolvedFieldFacts>
): ConflictRecord[] {
  const conflicts: ConflictRecord[] = [];

  if (policyConflict) {
    conflicts.push(policyConflict);
  }

  for (const req of requirements) {
    const factBundle = resolvedFacts.get(req.field);
    if (factBundle && factBundle.hasConflict && factBundle.conflictingFacts.length >= 2) {
      const docIds = [...new Set(factBundle.conflictingFacts.map((f) => f.sourceDocId))];
      if (docIds.length >= 2) {
        conflicts.push({
          type: 'fact_conflict',
          field: req.field,
          description: `Conflicting equally authoritative records for ${req.field}: ${factBundle.conflictingFacts
            .map((f) => `${f.sourceDocId} reports ${String(f.value)}`)
            .join(' vs ')}.`,
          docIds,
        });
      }
    }
  }

  return conflicts;
}
