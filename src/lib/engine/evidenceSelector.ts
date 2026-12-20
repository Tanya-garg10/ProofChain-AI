import type {
  ClassifiedDocument,
  ConflictRecord,
  Decision,
  RequirementEvaluation,
} from '../../types/contextWar';

export interface SelectedEvidenceResult {
  evidenceIds: string[];
  selectionReasons: Map<string, string>;
}

const MAX_EVIDENCE_IDS = 5;

function sortByDocOrder(ids: string[], orderMap: Map<string, number>): string[] {
  return [...ids].sort((a, b) => (orderMap.get(a) ?? 9999) - (orderMap.get(b) ?? 9999));
}

export function selectMinimalEvidence(
  decision: Decision,
  classifiedDocs: ClassifiedDocument[],
  activePolicyIds: string[],
  evaluations: RequirementEvaluation[],
  policyConflict: ConflictRecord | null
): SelectedEvidenceResult {
  const orderMap = new Map<string, number>();
  classifiedDocs.forEach((doc, idx) => orderMap.set(doc.id, idx));

  const validIds = new Set(classifiedDocs.map((d) => d.id));
  const selectionReasons = new Map<string, string>();
  const orderedPick: string[] = [];

  const add = (id: string, reason: string) => {
    if (!validIds.has(id)) return;
    if (!selectionReasons.has(id)) {
      selectionReasons.set(id, reason);
      orderedPick.push(id);
    }
  };

  if (decision === 'insufficient_info' && policyConflict) {
    for (const pid of sortByDocOrder(policyConflict.docIds, orderMap)) {
      add(pid, `Selected: equally authoritative policy conflicting on ${policyConflict.field}.`);
    }
  } else if (decision === 'ineligible') {
    // Smallest sufficient disqualifier: pick ONE clearest failed evaluation + its policy source
    const failed = evaluations.filter((e) => e.status === 'failed' && e.winningFact);
    if (failed.length > 0) {
      // Prefer official correction disqualifier if one exists, otherwise first failed requirement in document order
      const preferred =
        failed.find((e) => e.winningFact?.isCorrection) ??
        [...failed].sort(
          (a, b) =>
            (orderMap.get(a.winningFact!.sourceDocId) ?? 9999) -
            (orderMap.get(b.winningFact!.sourceDocId) ?? 9999)
        )[0];

      add(
        preferred.requirement.sourceDocId,
        `Selected: applicable final policy defining ${preferred.requirement.label}.`
      );
      add(
        preferred.winningFact!.sourceDocId,
        `Selected: minimal official record proving disqualifier (${preferred.requirement.label}: recorded ${String(
          preferred.winningFact!.value
        )}).`
      );
    } else if (activePolicyIds.length > 0) {
      add(activePolicyIds[0], 'Selected: applicable final policy.');
    }
  } else if (decision === 'eligible') {
    // Add all policy sources that supplied active requirements (deduplicated, document order)
    const policySources = sortByDocOrder(
      [...new Set(evaluations.map((e) => e.requirement.sourceDocId))],
      orderMap
    );
    for (const pid of policySources) {
      const clauses = evaluations
        .filter((e) => e.requirement.sourceDocId === pid)
        .map((e) => e.requirement.label);
      add(pid, `Selected: applicable final policy governing ${clauses.join(', ')}.`);
    }

    // Greedy set cover for student records proving every requirement with the fewest doc IDs
    const uncovered = new Set(evaluations.map((e) => e.requirement.id));
    const docCoverage = new Map<string, RequirementEvaluation[]>();

    for (const ev of evaluations) {
      if (ev.winningFact) {
        const list = docCoverage.get(ev.winningFact.sourceDocId) ?? [];
        list.push(ev);
        docCoverage.set(ev.winningFact.sourceDocId, list);
      }
    }

    while (uncovered.size > 0 && orderedPick.length < MAX_EVIDENCE_IDS) {
      let bestDocId: string | null = null;
      let bestCoverCount = 0;

      for (const [docId, evs] of docCoverage.entries()) {
        if (selectionReasons.has(docId)) continue;
        const count = evs.filter((ev) => uncovered.has(ev.requirement.id)).length;
        if (
          count > bestCoverCount ||
          (count === bestCoverCount &&
            count > 0 &&
            bestDocId !== null &&
            (orderMap.get(docId) ?? 9999) < (orderMap.get(bestDocId) ?? 9999))
        ) {
          bestDocId = docId;
          bestCoverCount = count;
        }
      }

      if (!bestDocId || bestCoverCount === 0) break;

      const coveredEvs = (docCoverage.get(bestDocId) ?? []).filter((ev) =>
        uncovered.has(ev.requirement.id)
      );
      add(
        bestDocId,
        `Selected: official record verifying ${coveredEvs
          .map((e) => `${e.requirement.label} (${String(e.winningFact?.value)})`)
          .join(', ')}.`
      );
      for (const ev of coveredEvs) {
        uncovered.delete(ev.requirement.id);
      }
    }
  } else {
    // insufficient_info (no policy conflict)
    const conflictEvs = evaluations.filter(
      (e) => e.status === 'conflict' && e.conflictingFacts && e.conflictingFacts.length >= 2
    );

    if (conflictEvs.length > 0) {
      const target = conflictEvs[0];
      add(
        target.requirement.sourceDocId,
        `Selected: applicable final policy requiring ${target.requirement.label}.`
      );
      const conflictIds = sortByDocOrder(
        [...new Set(target.conflictingFacts!.map((f) => f.sourceDocId))],
        orderMap
      );
      for (const cid of conflictIds) {
        const val = target.conflictingFacts!.find((f) => f.sourceDocId === cid)?.value;
        add(
          cid,
          `Selected: conflicting equal-authority record reporting ${target.requirement.field}=${String(val)}.`
        );
      }
    } else {
      // Missing information: cite the policy alone per Context War rules
      const missingEvs = evaluations.filter((e) => e.status === 'missing');
      const policyIds =
        missingEvs.length > 0
          ? sortByDocOrder([...new Set(missingEvs.map((e) => e.requirement.sourceDocId))], orderMap)
          : sortByDocOrder(activePolicyIds, orderMap);

      for (const pid of policyIds) {
        const missingLabels = missingEvs
          .filter((e) => e.requirement.sourceDocId === pid)
          .map((e) => e.requirement.label);
        add(
          pid,
          missingLabels.length > 0
            ? `Selected: applicable final policy requiring unverified field(s): ${missingLabels.join(', ')}.`
            : 'Selected: applicable final policy (no student records verify all requirements).'
        );
      }
    }
  }

  // Strictly enforce unique, valid, <= 5 evidence IDs sorted cleanly (preserving doc order)
  const finalUnique = [...new Set(orderedPick)]
    .filter((id) => validIds.has(id))
    .slice(0, MAX_EVIDENCE_IDS);

  const sortedFinal = sortByDocOrder(finalUnique, orderMap);

  return {
    evidenceIds: sortedFinal,
    selectionReasons,
  };
}
