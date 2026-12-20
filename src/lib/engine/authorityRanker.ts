export interface AuthoritySignals {
  isPolicy: boolean;
  isStudentRecord: boolean;
  isOfficial: boolean;
  isCorrection: boolean;
  isDraft: boolean;
  isSuperseded: boolean;
  isUnverified: boolean;
  isIrrelevantNoise: boolean;
  isFullReplacement: boolean;
  authorityRank: number;
  versionRank: number;
  dateScore: number;
  authorityNotes: string[];
}

const MONTH_MAP: Record<string, number> = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12,
};

export function extractDateScore(text: string): number {
  // 1. ISO date YYYY-MM-DD
  const iso = text.match(/\b(20\d{2})[-/](0?[1-9]|1[0-2])[-/](0?[1-9]|[12]\d|3[01])\b/);
  if (iso) {
    return Number(iso[1]) * 10000 + Number(iso[2]) * 100 + Number(iso[3]);
  }

  // 2. DD Month YYYY (e.g., 12 April 2026)
  const dmy = text.match(/\b(0?[1-9]|[12]\d|3[01])\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s*,?\s*(20\d{2})\b/i);
  if (dmy) {
    const m = MONTH_MAP[dmy[2].toLowerCase()] ?? 0;
    return Number(dmy[3]) * 10000 + m * 100 + Number(dmy[1]);
  }

  // 3. Month DD, YYYY (e.g., April 12, 2026)
  const mdy = text.match(/\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(0?[1-9]|[12]\d|3[01])\s*,?\s*(20\d{2})\b/i);
  if (mdy) {
    const m = MONTH_MAP[mdy[1].toLowerCase()] ?? 0;
    return Number(mdy[3]) * 10000 + m * 100 + Number(mdy[2]);
  }

  // 4. Month YYYY (avoid confusing graduation year "graduating in May 2026" with document date by checking context)
  const dateContext = text.match(/(?:dated?|as\s+of|issued|published|effective|released|updated|revised|on)\s*[:.]?\s*(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(20\d{2})\b/i);
  if (dateContext) {
    const m = MONTH_MAP[dateContext[1].toLowerCase()] ?? 0;
    return Number(dateContext[2]) * 10000 + m * 100 + 1;
  }

  // 5. DD/MM/YYYY
  const slash = text.match(/(?:dated?|as\s+of|issued|effective|updated)?\s*[:.]?\s*\b(0?[1-9]|[12]\d|3[01])[/](0?[1-9]|1[0-2])[/](20\d{2})\b/i);
  if (slash) {
    return Number(slash[3]) * 10000 + Number(slash[2]) * 100 + Number(slash[1]);
  }

  return 0;
}

export function extractVersionRank(text: string): number {
  let rank = 0;
  const verMatch = text.match(/\b(?:v(?:ersion)?|rev(?:ision)?|update|edition|amendment)\s*#?\s*(\d+(?:\.\d+)?)\b/i);
  if (verMatch) {
    rank = Math.max(rank, parseFloat(verMatch[1]));
  }
  if (/\b(?:final\s+addendum|second\s+correction|final\s+correction)\b/i.test(text)) {
    rank = Math.max(rank, 3);
  } else if (/\b(?:corrigendum|official\s+correction|amended|re-evaluation\s+correction|revised\s+transcript|updated\s+transcript)\b/i.test(text)) {
    rank = Math.max(rank, 2);
  } else if (/\bfinal\b/i.test(text)) {
    rank = Math.max(rank, 1);
  }
  return rank;
}

export function analyzeAuthority(text: string): AuthoritySignals {
  const lower = text.toLowerCase();
  const authorityNotes: string[] = [];

  // Unverified / hearsay / informal claim detection
  const unverifiedPattern = /\b(message\s+from|from\s+a?\s*senior|senior\s+(?:said|told|posted|mentioned|claims?|note|message)|student\s+(?:said|claimed|claims|note|self-report|email|message)|self-reported|whatsapp|telegram|slack|discord|reddit|forum|group\s*chat|rumor|rumour|hearsay|gossip|word\s+is|i\s+heard|heard\s+from|someone\s+said|friend\s+said|classmate|peer\s+note|unofficial|unverified|social\s+media|tweet|blog\s+post|alumni\s+post|casual\s+note|sticky\s+note|allegedly|supposedly|unconfirmed|estimated\s+by\s+student|according\s+to\s+(?:a\s+)?(?:senior|friend|student|rumor|reddit|whatsapp))\b/i;
  const isUnverified = unverifiedPattern.test(lower);
  if (isUnverified) authorityNotes.push('Contains informal/unverified source indicator.');

  // Draft detection
  const draftPattern = /\b(\(draft\)|draft\s+policy|policy\s*\(\s*draft\s*\)|draft\s+criteria|draft\s+notice|preliminary\s+policy|preliminary\s+draft|tentative\s+policy|proposed\s+policy|pending\s+approval|not\s+(?:yet\s+)?final(?:ized)?|unapproved|for\s+internal\s+review|working\s+draft|early\s+draft|rough\s+draft|initial\s+draft|draft\s+version)\b/i;
  const isDraft = draftPattern.test(lower);
  if (isDraft) authorityNotes.push('Marked as draft or pending approval.');

  // Superseded / outdated / voided detection
  const supersededPattern = /\b(superseded|outdated|deprecated|obsolete|archived|expired|withdrawn|revoked|cancelled|canceled|voided|no\s+longer\s+valid|no\s+longer\s+active|no\s+longer\s+applicable|previous\s+policy|old\s+policy|prior\s+policy|earlier\s+policy|old\s+transcript|previous\s+transcript|before\s+re-evaluation|pre-correction|replaced\s+by|superseded\s+by)\b/i;
  const isSuperseded = supersededPattern.test(lower);
  if (isSuperseded) authorityNotes.push('Explicitly marked outdated, withdrawn, or superseded.');

  // Official correction / amendment / addendum / updated record detection
  const correctionPattern = /\b(official\s+correction|corrigendum|addendum|policy\s+amendment|policy\s+correction|amended\s+policy|revised\s+policy|policy\s+update\s*\(\s*official\s*\)|updated\s+(?:official\s+)?transcript|revised\s+(?:official\s+)?transcript|corrected\s+(?:official\s+)?transcript|amended\s+(?:official\s+)?record|updated\s+(?:official\s+)?record|revised\s+(?:official\s+)?record|corrected\s+(?:official\s+)?record|grade\s+revision|re-?evaluation\s+(?:result|record|correction|update)|official\s+update|correction\s+notice|official\s+re-?issue|reissued\s+transcript|backlog\s+clearance\s+certificate|updated\s+exam\s*cell|correction\s+from\s+(?:the\s+)?(?:exam\s*cell|registrar|controller|placement\s*office)|supersedes\s+[A-Za-z0-9-]+|replaces\s+[A-Za-z0-9-]+|rectification\s+notice)\b/i;
  const isCorrection = !isUnverified && !isDraft && !isSuperseded && correctionPattern.test(lower);
  if (isCorrection) authorityNotes.push('Official correction, amendment, or updated record.');

  const isFullReplacement = /\b(supersedes\s+[A-Za-z0-9-]+|replaces\s+[A-Za-z0-9-]+|full\s+replacement|revised\s+final\s+policy|amended\s+final\s+policy|reissued\s+transcript|updated\s+official\s+transcript)\b/i.test(lower);

  // Policy vs student record cues
  const policyPattern = /\b(policy|eligibility\s+criteria|selection\s+criteria|hiring\s+criteria|shortlist\s+criteria|drive\s+criteria|drive\s+policy|drive\s+notice|requirements?\s*:|placement\s+circular|job\s+description|official\s+notification|corrigendum|addendum|criteria\s+for|minimum\s+cgpa|cgpa\s+of\s+at\s+least|must\s+have\s+(?:a\s+)?(?:cgpa|degree|branch)|only\s+open\s+to|eligible\s+branches|open\s+to\s+branches|requires?\s+(?:a\s+)?(?:cgpa|percentage|degree|branch|zero|no\s+active)|cutoff|cut-off|minimum\s+percentage|graduation\s+year\s+required|batch\s+eligible)\b/i;
  const officialPolicyAuthority = /\b(\(final\)|final\s+policy|policy\s*\(\s*final\s*\)|final\s+criteria|final\s+notice|approved\s+policy|official\s+policy|placement\s+office|tpo\s+official|campus\s+placement\s+circular|official\s+drive\s+notice|corrigendum|addendum|official\s+correction|amended\s+policy|revised\s+policy|effective\s+immediately|signed\s+by\s+(?:placement|tpo|dean|hr))\b/i;

  const studentRecordPattern = /\b(official\s+transcript|transcript|exam\s*cell|examination\s*cell|controller\s+of\s+examinations|\bcoe\b|registrar|academic\s+office|academic\s+record|university\s+record|marksheet|grade\s*sheet|grade\s*card|verified\s+record|official\s+record|dean['’]?s?\s+office|placement\s+office\s+record|erp\s+record|sis\s+record|bonafide|disciplinary\s+(?:committee|record|office)|proctor\s+record|backlog\s+clearance|re-?evaluation|provisional\s+degree|official\s+certificate|student\s+record|semester\s+grade)\b/i;
  const studentFactContent = /\b(cgpa\s*(?:is|of|:|=|\d)|active\s+backlogs?|zero\s+backlogs?|no\s+backlogs?|percentage\s*(?:is|of|:|=|\d)|graduating\s+in|graduation\s+year\s*:?\s*20\d{2}|batch\s+of\s+20\d{2}|good\s+academic\s+standing|academic\s+probation|disciplinary\s+(?:action|record|standing)|enrolled\s+in)\b/i;

  // Noise / campus logistics detection (clearly unrelated to eligibility rules or student facts)
  const noisePattern = /\b(cafeteria|canteen|lunch\s+menu|parking\s+lot|shuttle\s+bus|bus\s+timing|wi-?fi\s+password|maintenance\s+notice|library\s+hours|sports\s+day|cultural\s+fest|concert|workshop\s+on\s+yoga|holiday\s+notice|hostel\s+curfew|laundry|gym\s+membership|fire\s+drill|electricity\s+outage|weather\s+forecast|blood\s+donation|photo\s+booth|t-?shirt\s+distribution|dress\s+code|reporting\s+venue|auditorium\s+seating|refreshments|coffee\s+break|zoom\s+link|room\s+booking|printer\s+maintenance|lost\s+and\s+found)\b/i;

  const isPolicy =
    policyPattern.test(lower) &&
    !(
      studentRecordPattern.test(lower) &&
      !/\b(policy|criteria|corrigendum|addendum|requirements?|cutoff|cut-off|open\s+to|eligible\s+branches|at\s+least)\b/i.test(lower)
    );

  const isStudentRecord =
    !isPolicy && (studentRecordPattern.test(lower) || studentFactContent.test(lower));

  const isOfficial =
    !isUnverified &&
    !isDraft &&
    !isSuperseded &&
    ((isPolicy && (officialPolicyAuthority.test(lower) || isCorrection)) ||
      (isStudentRecord && studentRecordPattern.test(lower)) ||
      isCorrection);

  const isIrrelevantNoise =
    noisePattern.test(lower) && !isPolicy && !studentRecordPattern.test(lower);

  // Special case: policy without explicit "(final)" or "(draft)" or "unverified"
  // Treat explicit official placement office or "drive policy:" as authoritative only if not draft/unverified/superseded
  const implicitFinalPolicy =
    isPolicy &&
    !isDraft &&
    !isUnverified &&
    !isSuperseded &&
    /\b(policy|criteria|requirements|corrigendum|addendum)\b/i.test(lower) &&
    !/\b(blog|forum|rumor|rumour|senior|friend|student|whatsapp|telegram|slack|draft|tentative|proposed|old|preliminary)\b/i.test(lower);

  const effectiveOfficial = isOfficial || implicitFinalPolicy;

  const dateScore = extractDateScore(text);
  const versionRank = extractVersionRank(text);

  let authorityRank = 10;
  if (isIrrelevantNoise) {
    authorityRank = 0;
  } else if (isUnverified) {
    authorityRank = 10;
  } else if (isDraft) {
    authorityRank = 20;
  } else if (isSuperseded) {
    authorityRank = 30;
  } else if (isCorrection) {
    authorityRank = 100;
  } else if (effectiveOfficial) {
    authorityRank = 80;
    // Slight tie-break only NOT used to suppress equal-authority conflicts between e.g. exam cell and transcript!
    // Wait: both "Official transcript" and "Exam cell record" and "Registrar record" MUST share rank 80 so equal-authority conflicts are detected accurately!
  } else if (isStudentRecord) {
    // Student record without official issuer marker
    authorityRank = 45;
  }

  // Final safeguard: explicit "final" on a policy stays 80 unless it's a correction (100)
  if (effectiveOfficial && !isCorrection && /\b(final|approved|official)\b/i.test(lower)) {
    authorityNotes.push('Authoritative official/final source.');
  }

  return {
    isPolicy,
    isStudentRecord,
    isOfficial: effectiveOfficial,
    isCorrection,
    isDraft,
    isSuperseded,
    isUnverified,
    isIrrelevantNoise,
    isFullReplacement,
    authorityRank,
    versionRank,
    dateScore,
    authorityNotes,
  };
}
