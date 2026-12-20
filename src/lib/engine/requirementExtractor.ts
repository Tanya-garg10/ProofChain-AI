import type { EligibilityRequirement, RequirementField } from '../../types/contextWar';

const BRANCH_ALIASES: Array<{ code: string; patterns: RegExp[] }> = [
  { code: 'CSE', patterns: [/\bcomputer\s+science(?:\s+and\s+engineering|\s*&\s*engineering)?\b/i, /\bcse\b/i, /\bcs\b/i, /\bcomp\.?\s*sci\.?\b/i] },
  { code: 'IT', patterns: [/\binformation\s+technology\b/i, /\bit\b/i] },
  { code: 'ECE', patterns: [/\belectronics\s+(?:and|&)\s+communication(?:s)?(?:\s+engineering)?\b/i, /\bece\b/i] },
  { code: 'EEE', patterns: [/\belectrical\s+(?:and|&)\s+electronics(?:\s+engineering)?\b/i, /\beee\b/i] },
  { code: 'EE', patterns: [/\belectrical\s+engineering\b/i, /\bee\b/i] },
  { code: 'ME', patterns: [/\bmechanical\s+(?:engineering)?\b/i, /\bmech\.?\b/i, /\bme\b/i] },
  { code: 'CE', patterns: [/\bcivil\s+(?:engineering)?\b/i, /\bce\b/i] },
  { code: 'AIML', patterns: [/\bai\s*\/\s*ml\b/i, /\bai\s*(?:and|&)\s*ml\b/i, /\bartificial\s+intelligence(?:\s+(?:and|&)\s+machine\s+learning)?\b/i, /\baiml\b/i] },
  { code: 'DS', patterns: [/\bdata\s+science\b/i, /\bds\b/i] },
  { code: 'SE', patterns: [/\bsoftware\s+engineering\b/i, /\bse\b/i] },
  { code: 'CHE', patterns: [/\bchemical\s+(?:engineering)?\b/i, /\bche\b/i] },
  { code: 'BT', patterns: [/\bbiotech(?:nology)?\b/i, /\bbiomedical\b/i] },
  { code: 'AE', patterns: [/\baerospace\s+(?:engineering)?\b/i, /\baeronautical\b/i] },
];

const DEGREE_ALIASES: Array<{ code: string; pattern: RegExp }> = [
  { code: 'B.TECH', pattern: /\bb\.?\s*tech\b/i },
  { code: 'M.TECH', pattern: /\bm\.?\s*tech\b/i },
  { code: 'B.E.', pattern: /\bb\.?\s*e\.?(?=\s|,|\/|\)|$)/i },
  { code: 'M.E.', pattern: /\bm\.?\s*e\.?(?=\s|,|\/|\)|$)/i },
  { code: 'BCA', pattern: /\bb\.?\s*c\.?\s*a\.?\b/i },
  { code: 'MCA', pattern: /\bm\.?\s*c\.?\s*a\.?\b/i },
  { code: 'B.SC', pattern: /\bb\.?\s*sc\.?\b/i },
  { code: 'M.SC', pattern: /\bm\.?\s*sc\.?\b/i },
  { code: 'MBA', pattern: /\bm\.?\s*b\.?\s*a\.?\b/i },
  { code: 'BBA', pattern: /\bb\.?\s*b\.?\s*a\.?\b/i },
  { code: 'B.DES', pattern: /\bb\.?\s*des\.?\b/i },
  { code: 'PH.D', pattern: /\bph\.?\s*d\.?\b/i },
];

const NUMBER_WORDS: Record<string, number> = {
  zero: 0,
  none: 0,
  no: 0,
  nil: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
};

export function parseNumberOrWord(raw: string): number | null {
  const cleaned = raw.trim().toLowerCase();
  if (cleaned in NUMBER_WORDS) return NUMBER_WORDS[cleaned];
  const n = Number(cleaned.replace(/%$/, ''));
  return Number.isFinite(n) ? n : null;
}

export function extractCanonicalBranches(text: string): string[] {
  const found: string[] = [];
  for (const branch of BRANCH_ALIASES) {
    if (branch.patterns.some((p) => p.test(text))) {
      // Avoid matching lowercase English word "it" or "me" as branch unless uppercase or explicit branch context
      if (branch.code === 'IT' && !/\bIT\b/.test(text) && !/\binformation\s+technology\b/i.test(text)) {
        continue;
      }
      if (branch.code === 'ME' && !/\bME\b/.test(text) && !/\bmechanical\b/i.test(text) && !/\bmech\.?\b/i.test(text)) {
        continue;
      }
      if (branch.code === 'SE' && !/\bSE\b/.test(text) && !/\bsoftware\s+engineering\b/i.test(text)) {
        continue;
      }
      if (branch.code === 'CE' && !/\bCE\b/.test(text) && !/\bcivil\b/i.test(text)) {
        continue;
      }
      if (branch.code === 'EE' && !/\bEE\b/.test(text) && !/\belectrical\s+engineering\b/i.test(text)) {
        continue;
      }
      if (branch.code === 'DS' && !/\bDS\b/.test(text) && !/\bdata\s+science\b/i.test(text)) {
        continue;
      }
      if (branch.code === 'CS' || branch.code === 'CSE') {
        if (!/\bCS(?:E)?\b/.test(text) && !/\bcomputer\s+science\b/i.test(text) && !/\bcomp\.?\s*sci\.?\b/i.test(text)) {
          continue;
        }
      }
      found.push(branch.code);
    }
  }
  // If both EEE and EE matched solely due to overlap, keep EEE when EEE appeared without standalone "electrical engineering"
  if (found.includes('EEE') && found.includes('EE') && !/\belectrical\s+engineering\b/i.test(text)) {
    return found.filter((b) => b !== 'EE');
  }
  return [...new Set(found)];
}

export function extractCanonicalDegrees(text: string): string[] {
  const found: string[] = [];
  for (const deg of DEGREE_ALIASES) {
    if (deg.pattern.test(text)) {
      if (deg.code === 'B.E.' && !/\bB\.?\s*E\.?(?=\s|,|\/|\)|$)/.test(text)) continue;
      if (deg.code === 'M.E.' && !/\bM\.?\s*E\.?(?=\s|,|\/|\)|$)/.test(text)) continue;
      found.push(deg.code);
    }
  }
  return [...new Set(found)];
}

function addOrReplace(
  reqs: Map<RequirementField, EligibilityRequirement>,
  req: EligibilityRequirement
) {
  reqs.set(req.field, req);
}

export function extractRequirementsFromPolicy(
  docId: string,
  text: string
): EligibilityRequirement[] {
  const reqs = new Map<RequirementField, EligibilityRequirement>();
  let idx = 0;
  const nextId = (field: RequirementField) => `${docId}-${field}-${++idx}`;

  // 1. CGPA requirement
  const cgpaPatterns: Array<{ regex: RegExp; op: 'gte' | 'gt'; valGroup: number }> = [
    {
      regex: /(?:minimum|min\.?)\s+(?:cumulative\s+)?(?:cgpa|gpa)\s*(?:of|:|is|required|should\s+be|must\s+be)?\s*(?:>=|at\s+least)?\s*(\d+(?:\.\d+)?)/i,
      op: 'gte',
      valGroup: 1,
    },
    {
      regex: /(?:cgpa|gpa)\s*(?:of\s+)?(?:strictly\s+)?(?:greater\s+than|more\s+than|above|exceeding|>)\s*(\d+(?:\.\d+)?)/i,
      op: 'gt',
      valGroup: 1,
    },
    {
      regex: /(?:cgpa|gpa)\s*(?:of\s+)?(?:at\s+least|>=|≥|minimum|min\.?|not\s+less\s+than|no\s+less\s+than)\s*(\d+(?:\.\d+)?)/i,
      op: 'gte',
      valGroup: 1,
    },
    {
      regex: /(?:cgpa|gpa)\s*(?:must|should)?\s*(?:be\s+)?(\d+(?:\.\d+)?)\s*(?:\+|or\s+higher|or\s+above|and\s+above|or\s+more)/i,
      op: 'gte',
      valGroup: 1,
    },
    {
      regex: /(?:cgpa|gpa)\s*(?:revised|updated|corrected|lowered|raised|amended|changed)\s+(?:from\s+\d+(?:\.\d+)?\s+)?to\s+(?:at\s+least\s+)?(\d+(?:\.\d+)?)/i,
      op: 'gte',
      valGroup: 1,
    },
    {
      regex: /(?:at\s+least|minimum|>=)\s*(\d+(?:\.\d+)?)\s*(?:cgpa|gpa)/i,
      op: 'gte',
      valGroup: 1,
    },
    {
      regex: /(?:cgpa|gpa)\s*(?:cutoff|cut-off|threshold|requirement)\s*[:=-]?\s*(\d+(?:\.\d+)?)/i,
      op: 'gte',
      valGroup: 1,
    },
    {
      regex: /(?:cgpa|gpa)\s*[:=]\s*(\d+(?:\.\d+)?)\s*(?:min|minimum|\+|or\s+above|or\s+higher)?/i,
      op: 'gte',
      valGroup: 1,
    },
  ];

  for (const p of cgpaPatterns) {
    const m = text.match(p.regex);
    if (m) {
      const val = parseFloat(m[p.valGroup]);
      if (Number.isFinite(val) && val > 0 && val <= 10) {
        addOrReplace(reqs, {
          id: nextId('cgpa'),
          field: 'cgpa',
          label: `Minimum CGPA ${p.op === 'gt' ? '>' : '>='} ${val.toFixed(1)}`,
          op: p.op,
          value: val,
          sourceDocId: docId,
          rawClause: m[0].trim(),
        });
        break;
      }
    }
  }

  // 2. Active backlogs requirement
  const activeBacklogPatterns: Array<{ regex: RegExp; valGroup?: number; fixed?: number }> = [
    {
      regex: /(?:zero|no|0|nil|none)\s+(?:active|current|live|standing|pending)\s+(?:backlogs?|arrears?|atkt)/i,
      fixed: 0,
    },
    {
      regex: /(?:without|free\s+of|not\s+have\s+any)\s+(?:active|current|live|standing)\s+(?:backlogs?|arrears?)/i,
      fixed: 0,
    },
    {
      regex: /(?:active|current|live|standing)\s+(?:backlogs?|arrears?)\s*(?:must\s+be|should\s+be|allowed|:|=)?\s*(?:zero|no|none|nil|0)\b/i,
      fixed: 0,
    },
    {
      regex: /(?:at\s+most|max\.?|maximum|up\s+to|<=|≤|no\s+more\s+than)\s*(zero|no|none|one|two|three|four|\d+)\s+(?:active|current|live|standing)?\s*(?:backlogs?|arrears?)/i,
      valGroup: 1,
    },
    {
      regex: /(?:active|current|live|standing)\s+(?:backlogs?|arrears?)\s*(?:<=|≤|at\s+most|max(?:imum)?|up\s+to|not\s+exceeding|limit\s*:?)\s*(zero|no|none|one|two|three|four|\d+)/i,
      valGroup: 1,
    },
    {
      regex: /\b(zero|no|0|nil)\s+(?:backlogs?|arrears?)\b(?!\s+history)/i,
      fixed: 0,
    },
  ];

  for (const p of activeBacklogPatterns) {
    const m = text.match(p.regex);
    if (m) {
      const val = p.fixed !== undefined ? p.fixed : parseNumberOrWord(m[p.valGroup!]);
      if (val !== null && val >= 0 && val <= 20) {
        addOrReplace(reqs, {
          id: nextId('active_backlogs'),
          field: 'active_backlogs',
          label: val === 0 ? 'Zero active backlogs' : `At most ${val} active backlog${val === 1 ? '' : 's'}`,
          op: 'lte',
          value: val,
          sourceDocId: docId,
          rawClause: m[0].trim(),
        });
        break;
      }
    }
  }

  // 3. Total / history of backlogs
  const historyBacklogMatch = text.match(/(?:no|zero|0)\s+history\s+of\s+(?:backlogs?|arrears?)|(?:no|zero|0)\s+(?:past|total|historical)\s+(?:backlogs?|arrears?)/i);
  if (historyBacklogMatch) {
    addOrReplace(reqs, {
      id: nextId('total_backlogs'),
      field: 'total_backlogs',
      label: 'No history of backlogs',
      op: 'lte',
      value: 0,
      sourceDocId: docId,
      rawClause: historyBacklogMatch[0].trim(),
    });
  }

  // 4. 10th / 12th / overall percentage
  const tenthMatch = text.match(/(?:10th|tenth|ssc|class\s*x)\s*(?:grade|marks?|score|percentage|aggregate)?\s*(?:of\s+)?(?:at\s+least|minimum|min\.?|>=|≥)?\s*(\d{2}(?:\.\d+)?)\s*(?:%|percent)/i);
  if (tenthMatch) {
    const val = parseFloat(tenthMatch[1]);
    addOrReplace(reqs, {
      id: nextId('tenth_percentage'),
      field: 'tenth_percentage',
      label: `10th percentage >= ${val}%`,
      op: 'gte',
      value: val,
      sourceDocId: docId,
      rawClause: tenthMatch[0].trim(),
    });
  }

  const twelfthMatch = text.match(/(?:12th|twelfth|hsc|class\s*xii|intermediate)\s*(?:grade|marks?|score|percentage|aggregate)?\s*(?:of\s+)?(?:at\s+least|minimum|min\.?|>=|≥)?\s*(\d{2}(?:\.\d+)?)\s*(?:%|percent)/i);
  if (twelfthMatch) {
    const val = parseFloat(twelfthMatch[1]);
    addOrReplace(reqs, {
      id: nextId('twelfth_percentage'),
      field: 'twelfth_percentage',
      label: `12th percentage >= ${val}%`,
      op: 'gte',
      value: val,
      sourceDocId: docId,
      rawClause: twelfthMatch[0].trim(),
    });
  }

  // Overall percentage (exclude matches tied strictly to 10th/12th)
  const scrubbedForPct = text
    .replace(/(?:10th|tenth|ssc|class\s*x)\s*(?:grade|marks?|score|percentage|aggregate)?\s*(?:of\s+)?(?:at\s+least|minimum|min\.?|>=|≥)?\s*\d{2}(?:\.\d+)?\s*(?:%|percent)/gi, '')
    .replace(/(?:12th|twelfth|hsc|class\s*xii|intermediate)\s*(?:grade|marks?|score|percentage|aggregate)?\s*(?:of\s+)?(?:at\s+least|minimum|min\.?|>=|≥)?\s*\d{2}(?:\.\d+)?\s*(?:%|percent)/gi, '');

  const pctMatch =
    scrubbedForPct.match(/(?:minimum|min\.?|at\s+least|>=|≥)\s*(?:overall\s+|aggregate\s+)?(?:percentage|marks?|score)?\s*(?:of\s+)?(\d{2}(?:\.\d+)?)\s*(?:%|percent)/i) ||
    scrubbedForPct.match(/(?:overall|aggregate|percentage|marks?)\s*(?:of\s+)?(?:at\s+least|>=|≥|minimum|min\.?|must\s+be|:)?\s*(\d{2}(?:\.\d+)?)\s*(?:%|percent)(?:\s*(?:or\s+above|or\s+higher|\+))?/i);

  if (pctMatch) {
    const val = parseFloat(pctMatch[1]);
    if (val >= 35 && val <= 100) {
      addOrReplace(reqs, {
        id: nextId('percentage'),
        field: 'percentage',
        label: `Minimum percentage >= ${val}%`,
        op: 'gte',
        value: val,
        sourceDocId: docId,
        rawClause: pctMatch[0].trim(),
      });
    }
  }

  // 5. Graduation year / Batch
  const gradMultiMatch = text.match(/(?:graduation\s+year|graduating\s+(?:in|batch)|batch\s+of|class\s+of|batch|graduating\s+year|graduates?\s+of)\s*[:=-]?\s*((?:20\d{2})(?:\s*(?:,|\/|or|and)\s*20\d{2})*)/i) ||
    text.match(/\b((?:20\d{2})(?:\s*(?:\/|or)\s*20\d{2})*)\s+(?:graduating\s+)?(?:batch|graduates?|cohort|class)\b/i);

  if (gradMultiMatch) {
    const years = [...gradMultiMatch[1].matchAll(/20\d{2}/g)].map((m) => m[0]);
    if (years.length === 1) {
      addOrReplace(reqs, {
        id: nextId('graduation_year'),
        field: 'graduation_year',
        label: `Graduation year ${years[0]}`,
        op: 'eq',
        value: years[0],
        sourceDocId: docId,
        rawClause: gradMultiMatch[0].trim(),
      });
    } else if (years.length > 1) {
      addOrReplace(reqs, {
        id: nextId('graduation_year'),
        field: 'graduation_year',
        label: `Graduation year in ${years.join(', ')}`,
        op: 'in',
        value: [...new Set(years)],
        sourceDocId: docId,
        rawClause: gradMultiMatch[0].trim(),
      });
    }
  }

  // 6. Degree requirement
  const degreeContext = text.match(/(?:degree\s*(?:required|:)?|open\s+to|eligible\s+degrees?\s*:?|only\s+for|must\s+(?:be\s+pursuing|hold)\s+(?:a|an)?|program\s*:?)\s*([^.;]{3,90})/i);
  const degreeScanText = degreeContext ? degreeContext[1] : text;
  const degrees = extractCanonicalDegrees(degreeScanText);
  if (degrees.length > 0 && /\b(degree|open\s+to|eligible|only|must\s+(?:be|hold)|b\.?\s*tech|m\.?\s*tech|bca|mca|b\.?\s*sc|m\.?\s*sc|mba|b\.?\s*e\.)\b/i.test(text)) {
    addOrReplace(reqs, {
      id: nextId('degree'),
      field: 'degree',
      label: degrees.length === 1 ? `Degree: ${degrees[0]}` : `Degree in ${degrees.join(' / ')}`,
      op: degrees.length === 1 ? 'eq' : 'in',
      value: degrees.length === 1 ? degrees[0] : degrees,
      sourceDocId: docId,
      rawClause: (degreeContext ? degreeContext[0] : degrees.join(', ')).trim(),
    });
  }

  // 7. Branch requirement
  const branchExclusionMatch = text.match(/(?:excluding|except|not\s+open\s+to)\s+([A-Za-z0-9,/\s&]+?)(?=[.;]|$)/i);
  const branchInclusionMatch = text.match(/(?:eligible\s+branch(?:es)?|branch(?:es)?\s*(?:allowed|eligible|required|include|:)|open\s+(?:only\s+)?to|only\s+(?:from\s+)?|department(?:s)?\s*:?)\s*([^.;]{2,110})/i);
  const fromBranchMatch = text.match(/\b(?:from|in)\s+((?:(?:CSE|CS|IT|ECE|EEE|EE|ME|CE|AIML|DS|SE|CHE|BT|Computer\s+Science|Information\s+Technology|Electronics|Electrical|Mechanical|Civil|Chemical|Biotech(?:nology)?|Data\s+Science)(?:\s*(?:,|\/|or|and|&)\s*)?)+)(?:\s+branch(?:es)?)?/i);

  if (branchExclusionMatch) {
    const excluded = extractCanonicalBranches(branchExclusionMatch[1]);
    if (excluded.length > 0) {
      addOrReplace(reqs, {
        id: nextId('branch'),
        field: 'branch',
        label: `Branch excluding ${excluded.join(', ')}`,
        op: 'not_in',
        value: excluded,
        sourceDocId: docId,
        rawClause: branchExclusionMatch[0].trim(),
      });
    }
  } else if (branchInclusionMatch) {
    const branches = extractCanonicalBranches(branchInclusionMatch[1]);
    if (branches.length > 0) {
      addOrReplace(reqs, {
        id: nextId('branch'),
        field: 'branch',
        label: branches.length === 1 ? `Branch: ${branches[0]}` : `Branch in ${branches.join(', ')}`,
        op: branches.length === 1 ? 'eq' : 'in',
        value: branches.length === 1 ? branches[0] : branches,
        sourceDocId: docId,
        rawClause: branchInclusionMatch[0].trim(),
      });
    }
  } else if (fromBranchMatch) {
    const branches = extractCanonicalBranches(fromBranchMatch[1]);
    if (branches.length > 0) {
      addOrReplace(reqs, {
        id: nextId('branch'),
        field: 'branch',
        label: branches.length === 1 ? `Branch: ${branches[0]}` : `Branch in ${branches.join(', ')}`,
        op: branches.length === 1 ? 'eq' : 'in',
        value: branches.length === 1 ? branches[0] : branches,
        sourceDocId: docId,
        rawClause: fromBranchMatch[0].trim(),
      });
    }
  }

  // 8. Academic status requirement
  const academicStatusMatch = text.match(/\b(good\s+academic\s+standing|no\s+academic\s+probation|not\s+on\s+(?:academic\s+)?probation|currently\s+enrolled|active\s+enrollment|regular\s+full-?time\s+student|full-?time\s+enrolled)\b/i);
  if (academicStatusMatch) {
    addOrReplace(reqs, {
      id: nextId('academic_status'),
      field: 'academic_status',
      label: 'Good academic standing (no probation)',
      op: 'eq',
      value: 'good_standing',
      sourceDocId: docId,
      rawClause: academicStatusMatch[0].trim(),
    });
  }

  // 9. Disciplinary standing requirement
  const disciplinaryMatch = text.match(/\b(no\s+(?:pending\s+)?disciplinary\s+(?:action|record|case|violation|proceedings?)|clean\s+disciplinary\s+record|free\s+of\s+disciplinary\s+(?:action|issues)|no\s+code\s+of\s+conduct\s+violations?)\b/i);
  if (disciplinaryMatch) {
    addOrReplace(reqs, {
      id: nextId('standing_disciplinary'),
      field: 'standing_disciplinary',
      label: 'Clean disciplinary record',
      op: 'eq',
      value: 'clean',
      sourceDocId: docId,
      rawClause: disciplinaryMatch[0].trim(),
    });
  }

  // 10. Prior internship requirement
  const internshipMatch = text.match(/\b(?:at\s+least|minimum|min\.?)\s+(one|\d+)\s+(?:prior\s+)?internship|\bprior\s+internship\s+(?:experience\s+)?required\b/i);
  if (internshipMatch) {
    const val = internshipMatch[1] ? parseNumberOrWord(internshipMatch[1]) ?? 1 : 1;
    addOrReplace(reqs, {
      id: nextId('internship_experience'),
      field: 'internship_experience',
      label: `At least ${val} prior internship${val === 1 ? '' : 's'}`,
      op: 'gte',
      value: val,
      sourceDocId: docId,
      rawClause: internshipMatch[0].trim(),
    });
  }

  return [...reqs.values()];
}
