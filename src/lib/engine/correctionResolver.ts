import type { ClassifiedDocument, ExtractedFact, RequirementField } from '../../types/contextWar';

export interface ResolvedFieldFacts {
  field: RequirementField;
  winningFact?: ExtractedFact;
  conflictingFacts: ExtractedFact[];
  supersededFacts: ExtractedFact[];
  hasConflict: boolean;
}

function normalizeFactValue(val: ExtractedFact['value']): string {
  if (typeof val === 'string') return val.trim().toUpperCase();
  if (typeof val === 'number') return Number(val.toFixed(4)).toString();
  return String(val);
}

function findExplicitlySupersededRecordIds(docs: ClassifiedDocument[]): Set<string> {
  const superseded = new Set<string>();
  for (const doc of docs) {
    if (doc.category !== 'record_official' && doc.category !== 'record_correction') continue;
    const matches = doc.sanitizedText.matchAll(/\b(?:supersedes|replaces|corrects|amends|updates\s+record)\s+([A-Za-z0-9_-]+)/gi);
    for (const m of matches) {
      superseded.add(m[1]);
    }
  }
  return superseded;
}

export function resolveOfficialFactsWithCorrections(
  classifiedDocs: ClassifiedDocument[],
  targetStudent: string | null
): Map<RequirementField, ResolvedFieldFacts> {
  const officialDocs = classifiedDocs.filter(
    (d) => d.category === 'record_official' || d.category === 'record_correction'
  );

  // Filter strictly to target student records (ignore mismatch!)
  const studentScopedDocs = officialDocs.filter((d) => {
    if (d.studentMatch === 'exact' || d.studentMatch === 'partial') return true;
    if (!targetStudent && d.studentMatch === 'none') return true;
    return false;
  });

  const explicitSuperseded = findExplicitlySupersededRecordIds(studentScopedDocs);
  const activeDocs = studentScopedDocs.filter((d) => !explicitSuperseded.has(d.id));

  const grouped = new Map<RequirementField, ExtractedFact[]>();
  for (const doc of activeDocs) {
    for (const fact of doc.extractedFacts) {
      const list = grouped.get(fact.field) ?? [];
      list.push(fact);
      grouped.set(fact.field, list);
    }
  }

  const resolved = new Map<RequirementField, ResolvedFieldFacts>();

  for (const [field, facts] of grouped.entries()) {
    if (facts.length === 0) continue;

    // Sort descending by (isCorrection, authorityRank, versionRank, dateScore)
    const sorted = [...facts].sort((a, b) => {
      if (a.isCorrection !== b.isCorrection) return a.isCorrection ? -1 : 1;
      if (a.authorityRank !== b.authorityRank) return b.authorityRank - a.authorityRank;
      if (a.versionRank !== b.versionRank) return b.versionRank - a.versionRank;
      if (a.dateScore !== b.dateScore) return b.dateScore - a.dateScore;
      return 0;
    });

    const top = sorted[0];
    const tiedTop = sorted.filter(
      (f) =>
        f.isCorrection === top.isCorrection &&
        f.authorityRank === top.authorityRank &&
        f.versionRank === top.versionRank &&
        f.dateScore === top.dateScore
    );

    const distinctValues = new Set(tiedTop.map((f) => normalizeFactValue(f.value)));
    const supersededFacts = sorted.filter((f) => !tiedTop.includes(f));

    if (distinctValues.size > 1) {
      // Deduplicate one representative fact per distinct doc/value
      const seenDocVal = new Set<string>();
      const uniqueConflicts = tiedTop.filter((f) => {
        const k = `${f.sourceDocId}:${normalizeFactValue(f.value)}`;
        if (seenDocVal.has(k)) return false;
        seenDocVal.add(k);
        return true;
      });
      resolved.set(field, {
        field,
        conflictingFacts: uniqueConflicts,
        supersededFacts,
        hasConflict: true,
      });
    } else {
      resolved.set(field, {
        field,
        winningFact: top,
        conflictingFacts: [],
        supersededFacts,
        hasConflict: false,
      });
    }
  }

  return resolved;
}
