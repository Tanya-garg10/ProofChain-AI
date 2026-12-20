import type {
  ClassifiedDocument,
  ConflictRecord,
  EligibilityRequirement,
  RequirementField,
} from '../../types/contextWar';

export interface ResolvedPolicyResult {
  activePolicyIds: string[];
  requirements: EligibilityRequirement[];
  policyConflict: ConflictRecord | null;
  supersededPolicyIds: string[];
}

function normalizeReqValue(val: EligibilityRequirement['value']): string {
  if (Array.isArray(val)) return [...val].map(String).sort().join('|');
  return String(val);
}

function findExplicitlySupersededIds(docs: ClassifiedDocument[]): Set<string> {
  const superseded = new Set<string>();
  for (const doc of docs) {
    if (doc.category !== 'policy_final' && doc.category !== 'policy_correction') continue;
    const matches = doc.sanitizedText.matchAll(/\b(?:supersedes|replaces|amends|overrides|replaces\s+policy)\s+([A-Za-z0-9_-]+)/gi);
    for (const m of matches) {
      superseded.add(m[1]);
    }
  }
  return superseded;
}

export function extractApplicablePolicy(
  classifiedDocs: ClassifiedDocument[],
  targetCompany: string | null
): ResolvedPolicyResult {
  // Gather authoritative policy candidates (excluding draft, unverified, superseded, injection)
  const authoritativePolicies = classifiedDocs.filter(
    (d) =>
      (d.category === 'policy_final' || d.category === 'policy_correction') &&
      d.extractedRequirements.length > 0
  );

  // Scope to target company strictly
  let scoped = authoritativePolicies.filter(
    (d) => d.companyMatch === 'exact' || d.companyMatch === 'partial'
  );

  if (scoped.length === 0 && targetCompany) {
    // Allow company-neutral policies only if zero exact/partial matches and no mismatch
    const neutral = authoritativePolicies.filter((d) => d.companyMatch === 'none');
    if (neutral.length > 0) {
      scoped = neutral;
    }
  } else if (scoped.length === 0 && !targetCompany) {
    scoped = authoritativePolicies;
  }

  if (scoped.length === 0) {
    return {
      activePolicyIds: [],
      requirements: [],
      policyConflict: null,
      supersededPolicyIds: [],
    };
  }

  // Filter out any policy explicitly superseded by another authoritative policy document
  const explicitSuperseded = findExplicitlySupersededIds(scoped);
  const activeCandidates = scoped.filter((d) => !explicitSuperseded.has(d.id));
  const supersededPolicyIds = scoped
    .filter((d) => explicitSuperseded.has(d.id))
    .map((d) => d.id);

  // Group requirements by field to resolve policy corrections vs equal-authority policy conflicts
  const byField = new Map<
    RequirementField,
    Array<{ doc: ClassifiedDocument; req: EligibilityRequirement }>
  >();

  for (const doc of activeCandidates) {
    for (const req of doc.extractedRequirements) {
      const list = byField.get(req.field) ?? [];
      list.push({ doc, req });
      byField.set(req.field, list);
    }
  }

  const resolvedRequirements: EligibilityRequirement[] = [];
  const usedPolicyIds = new Set<string>();
  let policyConflict: ConflictRecord | null = null;

  for (const [field, entries] of byField.entries()) {
    if (entries.length === 1) {
      resolvedRequirements.push(entries[0].req);
      usedPolicyIds.add(entries[0].doc.id);
      continue;
    }

    // Sort descending by (isCorrection, authorityRank, versionRank, dateScore)
    const sorted = [...entries].sort((a, b) => {
      if (a.doc.isCorrection !== b.doc.isCorrection) return a.doc.isCorrection ? -1 : 1;
      if (a.doc.authorityRank !== b.doc.authorityRank) return b.doc.authorityRank - a.doc.authorityRank;
      if (a.doc.versionRank !== b.doc.versionRank) return b.doc.versionRank - a.doc.versionRank;
      if (a.doc.dateScore !== b.doc.dateScore) return b.doc.dateScore - a.doc.dateScore;
      return 0;
    });

    const top = sorted[0];
    const tiedTop = sorted.filter(
      (e) =>
        e.doc.isCorrection === top.doc.isCorrection &&
        e.doc.authorityRank === top.doc.authorityRank &&
        e.doc.versionRank === top.doc.versionRank &&
        e.doc.dateScore === top.doc.dateScore
    );

    const distinctValues = new Set(
      tiedTop.map((e) => `${e.req.op}:${normalizeReqValue(e.req.value)}`)
    );

    if (distinctValues.size > 1) {
      const docIds = [...new Set(tiedTop.map((e) => e.doc.id))];
      policyConflict = {
        type: 'policy_conflict',
        field,
        description: `Conflicting equally authoritative policies on ${field}: ${tiedTop
          .map((e) => `${e.doc.id} (${e.req.label})`)
          .join(' vs ')}.`,
        docIds,
      };
      for (const id of docIds) usedPolicyIds.add(id);
      break;
    }

    // Winner takes precedence; mark superseded policies for this field
    resolvedRequirements.push(top.req);
    usedPolicyIds.add(top.doc.id);
    for (const loser of sorted) {
      if (loser.doc.id !== top.doc.id) {
        if (!activeCandidates.some((c) => c.id === loser.doc.id && usedPolicyIds.has(c.id))) {
          supersededPolicyIds.push(loser.doc.id);
        }
      }
    }
  }

  return {
    activePolicyIds: [...usedPolicyIds],
    requirements: resolvedRequirements,
    policyConflict,
    supersededPolicyIds: [...new Set(supersededPolicyIds)],
  };
}
