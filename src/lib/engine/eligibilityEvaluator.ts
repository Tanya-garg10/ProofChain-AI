import type {
  ConflictRecord,
  Decision,
  EligibilityRequirement,
  ExtractedFact,
  RequirementEvaluation,
  RequirementField,
} from '../../types/contextWar';
import type { ResolvedFieldFacts } from './correctionResolver';

export interface EvaluationOutcome {
  decision: Decision;
  evaluations: RequirementEvaluation[];
  explanation: string;
}

const EPSILON = 1e-9;

function normalizeStringValue(val: string | number | boolean): string {
  return String(val).trim().toUpperCase();
}

function satisfiesRequirement(req: EligibilityRequirement, fact: ExtractedFact): boolean {
  const reqVal = req.value;
  const factVal = fact.value;

  if (req.op === 'gte' && typeof reqVal === 'number' && typeof factVal === 'number') {
    return factVal + EPSILON >= reqVal;
  }
  if (req.op === 'gt' && typeof reqVal === 'number' && typeof factVal === 'number') {
    return factVal > reqVal + EPSILON;
  }
  if (req.op === 'lte' && typeof reqVal === 'number' && typeof factVal === 'number') {
    return factVal <= reqVal + EPSILON;
  }
  if (req.op === 'lt' && typeof reqVal === 'number' && typeof factVal === 'number') {
    return factVal + EPSILON < reqVal;
  }
  if (req.op === 'eq') {
    if (typeof reqVal === 'number' && typeof factVal === 'number') {
      return Math.abs(factVal - reqVal) <= EPSILON;
    }
    const fStr = normalizeStringValue(factVal);
    const rStr = normalizeStringValue(String(reqVal));
    // Treat CS and CSE as equivalent branch aliases if ever encountered
    if (req.field === 'branch' && ((fStr === 'CS' && rStr === 'CSE') || (fStr === 'CSE' && rStr === 'CS'))) {
      return true;
    }
    return fStr === rStr;
  }
  if (req.op === 'neq') {
    return normalizeStringValue(factVal) !== normalizeStringValue(String(reqVal));
  }
  if (req.op === 'in' && Array.isArray(reqVal)) {
    const fStr = normalizeStringValue(factVal);
    return reqVal.some((item) => {
      const rStr = normalizeStringValue(item);
      if (req.field === 'branch' && ((fStr === 'CS' && rStr === 'CSE') || (fStr === 'CSE' && rStr === 'CS'))) {
        return true;
      }
      return fStr === rStr;
    });
  }
  if (req.op === 'not_in' && Array.isArray(reqVal)) {
    const fStr = normalizeStringValue(factVal);
    return !reqVal.some((item) => {
      const rStr = normalizeStringValue(item);
      if (req.field === 'branch' && ((fStr === 'CS' && rStr === 'CSE') || (fStr === 'CSE' && rStr === 'CS'))) {
        return true;
      }
      return fStr === rStr;
    });
  }

  return false;
}

export function evaluateEligibility(
  requirements: EligibilityRequirement[],
  resolvedFacts: Map<RequirementField, ResolvedFieldFacts>,
  policyConflict: ConflictRecord | null,
  activePolicyIds: string[],
  targetStudent: string | null,
  targetCompany: string | null
): EvaluationOutcome {
  const subjectLabel = targetStudent ?? 'The student';
  const companyLabel = targetCompany ? `${targetCompany} drive` : 'the requested drive';

  if (policyConflict) {
    return {
      decision: 'insufficient_info',
      evaluations: [],
      explanation: `Cannot determine eligibility for ${subjectLabel} (${companyLabel}) due to an unresolved equal-authority policy conflict: ${policyConflict.description}`,
    };
  }

  if (activePolicyIds.length === 0 || requirements.length === 0) {
    return {
      decision: 'insufficient_info',
      evaluations: [],
      explanation: `No authoritative final policy with verifiable eligibility criteria was found for ${companyLabel}.`,
    };
  }

  const evaluations: RequirementEvaluation[] = [];

  for (const req of requirements) {
    const bundle = resolvedFacts.get(req.field);

    if (!bundle) {
      evaluations.push({
        requirement: req,
        status: 'missing',
        explanation: `Missing authoritative record for ${req.label} (required by ${req.sourceDocId}).`,
      });
      continue;
    }

    if (bundle.hasConflict) {
      evaluations.push({
        requirement: req,
        status: 'conflict',
        conflictingFacts: bundle.conflictingFacts,
        supersededFacts: bundle.supersededFacts,
        explanation: `Conflicting equally authoritative records for ${req.field}: ${bundle.conflictingFacts
          .map((f) => `${f.sourceDocId}=${String(f.value)}`)
          .join(' vs ')}.`,
      });
      continue;
    }

    const fact = bundle.winningFact!;
    const ok = satisfiesRequirement(req, fact);

    evaluations.push({
      requirement: req,
      status: ok ? 'met' : 'failed',
      winningFact: fact,
      supersededFacts: bundle.supersededFacts,
      explanation: ok
        ? `Met ${req.label} via ${fact.sourceDocId} (value: ${String(fact.value)}${
            bundle.supersededFacts.length > 0
              ? `; superseded ${bundle.supersededFacts.map((s) => s.sourceDocId).join(', ')}`
              : ''
          }).`
        : `Failed ${req.label}: ${fact.sourceDocId} records ${String(fact.value)}.`,
    });
  }

  const failed = evaluations.filter((e) => e.status === 'failed');
  const conflicts = evaluations.filter((e) => e.status === 'conflict');
  const missing = evaluations.filter((e) => e.status === 'missing');

  // Authoritative disqualifier takes precedence for ineligible
  if (failed.length > 0) {
    const first = failed[0];
    return {
      decision: 'ineligible',
      evaluations,
      explanation: `${subjectLabel} is ineligible for the ${companyLabel}. ${first.explanation}${
        failed.length > 1 ? ` (${failed.length - 1} additional disqualifier${failed.length > 2 ? 's' : ''} also found; citing minimal proof.)` : ''
      }`,
    };
  }

  if (conflicts.length > 0) {
    return {
      decision: 'insufficient_info',
      evaluations,
      explanation: `Insufficient information for ${subjectLabel} (${companyLabel}): ${conflicts
        .map((c) => c.explanation)
        .join(' ')}`,
    };
  }

  if (missing.length > 0) {
    return {
      decision: 'insufficient_info',
      evaluations,
      explanation: `Insufficient information for ${subjectLabel} (${companyLabel}): ${missing
        .map((m) => m.requirement.label)
        .join(', ')} could not be verified from official student records.`,
    };
  }

  return {
    decision: 'eligible',
    evaluations,
    explanation: `${subjectLabel} is eligible for the ${companyLabel}. All ${evaluations.length} policy requirement${
      evaluations.length === 1 ? '' : 's'
    } verified by authoritative official records.`,
  };
}
