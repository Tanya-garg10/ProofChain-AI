import type {
  ContextWarRequest,
  DetailedVerificationResult,
} from '../../types/contextWar';
import { ContextWarRequestSchema } from '../validation/schemas';
import { detectConflicts } from './conflictDetector';
import { resolveOfficialFactsWithCorrections } from './correctionResolver';
import { classifyDocuments } from './documentClassifier';
import { evaluateEligibility } from './eligibilityEvaluator';
import { extractQuestionEntities } from './entityMatcher';
import { selectMinimalEvidence } from './evidenceSelector';
import { buildAndValidateStrictResponse } from './outputValidator';
import { extractApplicablePolicy } from './policyExtractor';

export function verifyEligibilityDeterministic(
  rawInput: unknown
): DetailedVerificationResult {
  const start = performance.now();
  const parsed = ContextWarRequestSchema.parse(rawInput) as ContextWarRequest;
  const validDocIds = new Set(parsed.documents.map((d) => d.id));

  // 1. Extract student & company entities from question
  const entities = extractQuestionEntities(parsed.question);

  // 2. Classify all documents (prompt defense, authority rank, entity match, extraction)
  const classifiedDocs = classifyDocuments(parsed.documents, entities);

  // 3. Identify applicable final policy (handles corrections, supersession, policy conflicts)
  const policyResult = extractApplicablePolicy(classifiedDocs, entities.targetCompany);

  // 4. Resolve student official facts (handles corrections, updates, equal-authority ties)
  const resolvedFacts = resolveOfficialFactsWithCorrections(
    classifiedDocs,
    entities.targetStudent
  );

  // 5. Detect conflicts across policies and official facts
  const conflicts = detectConflicts(
    policyResult.policyConflict,
    policyResult.requirements,
    resolvedFacts
  );

  // 6. Evaluate eligibility deterministically
  const evaluation = evaluateEligibility(
    policyResult.requirements,
    resolvedFacts,
    policyResult.policyConflict,
    policyResult.activePolicyIds,
    entities.targetStudent,
    entities.targetCompany
  );

  // 7. Select smallest sufficient evidence set (max 5 unique valid IDs)
  const selection = selectMinimalEvidence(
    evaluation.decision,
    classifiedDocs,
    policyResult.activePolicyIds,
    evaluation.evaluations,
    policyResult.policyConflict
  );

  // 8. Refine per-document selected/ignored reasons for the Evidence Explorer
  const selectedSet = new Set(selection.evidenceIds);
  const supersededPolicySet = new Set(policyResult.supersededPolicyIds);
  const supersededFactDocs = new Set<string>();
  for (const ev of evaluation.evaluations) {
    for (const s of ev.supersededFacts ?? []) {
      supersededFactDocs.add(s.sourceDocId);
    }
  }

  const annotatedDocs = classifiedDocs.map((doc) => {
    if (selectedSet.has(doc.id)) {
      return {
        ...doc,
        selected: true,
        reason: selection.selectionReasons.get(doc.id) ?? 'Selected as minimal sufficient proof.',
      };
    }

    if (supersededPolicySet.has(doc.id)) {
      return {
        ...doc,
        selected: false,
        reason: 'Ignored: superseded by a newer or official correction policy document.',
      };
    }

    if (supersededFactDocs.has(doc.id)) {
      return {
        ...doc,
        selected: false,
        reason: 'Ignored: superseded by an updated official record or correction.',
      };
    }

    if (
      evaluation.decision === 'ineligible' &&
      doc.category === 'record_official' &&
      (doc.studentMatch === 'exact' || doc.studentMatch === 'partial')
    ) {
      return {
        ...doc,
        selected: false,
        reason: 'Ignored: omitted to keep evidence minimal (one official disqualifier is sufficient).',
      };
    }

    return {
      ...doc,
      selected: false,
    };
  });

  // 9. Validate strict 3-field response contract
  const response = buildAndValidateStrictResponse(
    parsed.case_id,
    evaluation.decision,
    selection.evidenceIds,
    validDocIds
  );

  const processingMs = Math.max(0.1, Number((performance.now() - start).toFixed(2)));

  return {
    response,
    trace: {
      question: parsed.question,
      targetStudent: entities.targetStudent,
      targetCompany: entities.targetCompany,
      activePolicyIds: policyResult.activePolicyIds,
      policyConflict: policyResult.policyConflict,
      requirements: policyResult.requirements,
      evaluations: evaluation.evaluations,
      conflicts,
      classifiedDocuments: annotatedDocs,
      explanation: evaluation.explanation,
      engineMode: 'deterministic',
      processingMs,
    },
  };
}
