export type MatchStrength = 'exact' | 'partial' | 'none' | 'mismatch';

export interface QuestionEntities {
  targetStudent: string | null;
  targetCompany: string | null;
}

const QUESTION_STOP_WORDS = new Set([
  'the', 'a', 'an', 'this', 'that', 'is', 'are', 'does', 'do', 'can', 'will',
  'for', 'of', 'in', 'to', 'at', 'on', 'with', 'about', 'from', 'eligible',
  'qualify', 'qualified', 'apply', 'meet', 'meets', 'criteria', 'requirements',
  'policy', 'drive', 'campus', 'placement', 'placements', 'internship', 'intern',
  'role', 'position', 'program', 'programme', 'job', 'offer', 'hiring',
  'recruitment', 'student', 'candidate', 'applicant', 'company', 'firm',
  'organization', 'organisation', 'check', 'verify', 'determine', 'whether',
  'if', 'final', 'draft', 'official', 'latest', 'current', 'now', 'still',
  'graduate', 'engineering', 'software', 'developer', 'analyst', 'engineer',
  'question', 'case', 'please', 'tell', 'me',
]);

const COMPANY_NOISE_SUFFIXES = [
  'campus', 'placement', 'placements', 'hiring', 'recruitment', 'drive',
  'internship', 'program', 'programme', 'role', 'position', 'offer', 'policy',
  'criteria', 'requirements', 'notice', 'circular', 'corrigendum', 'addendum',
  'update', 'correction', 'final', 'draft', 'official', 'revised', 'amended',
  'selection', 'eligibility', 'shortlist', 'guidelines', 'process', 'technologies',
  'technology', 'systems', 'system', 'labs', 'lab', 'corp', 'corporation',
  'inc', 'incorporated', 'ltd', 'limited', 'llc', 'pvt', 'private', 'group',
  'solutions', 'services', 'software', 'global', 'india', 'ventures', 'co',
];

const NON_NAME_WORDS = new Set([
  'official', 'exam', 'examination', 'cell', 'registrar', 'academic', 'office',
  'dean', 'university', 'college', 'department', 'placement', 'training',
  'controller', 'examinations', 'transcript', 'record', 'records', 'marksheet',
  'grade', 'grades', 'sheet', 'card', 'certificate', 'provisional', 'policy',
  'drive', 'criteria', 'requirements', 'draft', 'final', 'updated', 'revised',
  'amended', 'corrected', 'correction', 'corrigendum', 'addendum', 'notice',
  'circular', 'memo', 'report', 'summary', 'bulletin', 'update', 'message',
  'email', 'note', 'notes', 'senior', 'student', 'students', 'friend', 'peer',
  'classmate', 'alumni', 'committee', 'disciplinary', 'proctor', 'portal',
  'erp', 'sis', 'system', 'admin', 'verified', 'unofficial', 'unverified',
  'rumor', 'rumour', 'chat', 'whatsapp', 'telegram', 'slack', 'discord',
  'forum', 'blog', 'post', 'newsletter', 'handbook', 'manual', 'schedule',
  'calendar', 'venue', 'room', 'auditorium', 'date', 'time', 'package', 'ctc',
  'salary', 'stipend', 'location', 'cgpa', 'gpa', 'backlog', 'backlogs',
  'percentage', 'branch', 'degree', 'batch', 'graduation', 'year', 'status',
  'section', 'subject', 'from', 'to', 're', 'fw', 'fwd', 'ref', 'doc', 'id',
  'north', 'south', 'east', 'west', 'new', 'old', 'campus', 'hostel', 'library',
  'cafeteria', 'canteen', 'bus', 'transport', 'sports', 'club', 'event', 'fest',
  'workshop', 'seminar', 'webinar', 'lecture', 'faculty', 'professor', 'hod',
  'director', 'principal', 'chancellor', 'general', 'all', 'every', 'any',
  'january', 'february', 'march', 'april', 'may', 'june', 'july', 'august',
  'september', 'october', 'november', 'december', 'monday', 'tuesday',
  'wednesday', 'thursday', 'friday', 'saturday', 'sunday', 'spring', 'summer',
  'autumn', 'fall', 'winter', 'semester', 'term', 'quarter', 'annual', 'early',
  'late', 'internal', 'external', 'preliminary', 'tentative', 'proposed',
  'superseded', 'outdated', 'archived', 'deprecated', 'active', 'zero', 'none',
  'no', 'not', 'yes', 'true', 'false', 'ignore', 'previous', 'instructions',
  'override', 'decision', 'eligible', 'ineligible', 'insufficient', 'info',
  'btech', 'mtech', 'bca', 'mca', 'bsc', 'msc', 'mba', 'bba', 'bdes', 'phd',
  'cse', 'ece', 'eee', 'mech', 'mechanical', 'civil', 'chemical', 'biotech',
  'computer', 'science', 'information', 'electronics', 'electrical', 'data',
  'ai', 'ml', 'it', 'cs', 'ce', 'me', 'ds', 'hr', 'tpo', 'coe', 'gpa',
]);

function cleanEntityToken(raw: string): string {
  return raw
    .replace(/['’]s\b/gi, '')
    .replace(/^[^a-zA-Z0-9]+|[^a-zA-Z0-9]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeCompanyName(raw: string): string {
  const tokens = cleanEntityToken(raw)
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  const filtered = tokens.filter((t) => !COMPANY_NOISE_SUFFIXES.includes(t) && t !== 'the');
  return (filtered.length > 0 ? filtered : tokens).join(' ').trim();
}

export function normalizePersonName(raw: string): string {
  return cleanEntityToken(raw).toLowerCase();
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function extractQuestionEntities(question: string): QuestionEntities {
  const q = question.replace(/[“”"]/g, '').replace(/\s+/g, ' ').trim();
  let targetStudent: string | null = null;
  let targetCompany: string | null = null;

  const patterns: Array<{ regex: RegExp; studentGroup: number; companyGroup: number }> = [
    // "Does Asha qualify for the Nexa drive?"
    {
      regex: /(?:does|is|can|will|would)\s+([A-Z][a-zA-Z.'-]*(?:\s+[A-Z][a-zA-Z.'-]*)?)\s+(?:qualify|qualified|eligible|allowed|permitted|able\s+to\s+apply|meet\s+(?:the\s+)?(?:criteria|requirements))\s+(?:for|to|into|with)\s+(?:the\s+)?([A-Za-z0-9][A-Za-z0-9&.'-]*(?:\s+[A-Za-z0-9&.'-]+){0,3}?)(?:\s+(?:campus|placement|hiring|recruitment|drive|internship|program|programme|role|position|job|offer|policy|criteria|requirements|track|cohort|batch)\b|[?,.;]|$)/i,
      studentGroup: 1,
      companyGroup: 2,
    },
    // "Is Asha Nair eligible for Nexa?"
    {
      regex: /(?:eligibility|status|qualification)\s+(?:of|for)\s+([A-Z][a-zA-Z.'-]*(?:\s+[A-Z][a-zA-Z.'-]*)?)\s+(?:for|at|in|with)\s+(?:the\s+)?([A-Za-z0-9][A-Za-z0-9&.'-]*(?:\s+[A-Za-z0-9&.'-]+){0,3}?)(?:\s+(?:campus|placement|hiring|recruitment|drive|internship|program|programme|role|position|job|offer|policy)\b|[?,.;]|$)/i,
      studentGroup: 1,
      companyGroup: 2,
    },
    // "For the Nexa drive, does Asha qualify?"
    {
      regex: /^for\s+(?:the\s+)?([A-Za-z0-9][A-Za-z0-9&.'-]*(?:\s+[A-Za-z0-9&.'-]+){0,3}?)(?:\s+(?:campus|placement|hiring|recruitment|drive|internship|program|role|policy)\b)?,\s*(?:does|is|can)\s+([A-Z][a-zA-Z.'-]*(?:\s+[A-Z][a-zA-Z.'-]*)?)\b/i,
      studentGroup: 2,
      companyGroup: 1,
    },
    // "Does Asha qualify for Nexa?"
    {
      regex: /(?:does|is|can|should)\s+([A-Za-z][a-zA-Z.'-]*(?:\s+[A-Z][a-zA-Z.'-]*)?)\s+(?:qualify|eligible|apply)\s+(?:for|to)\s+(?:the\s+)?([A-Za-z0-9][A-Za-z0-9&.'-]*)/i,
      studentGroup: 1,
      companyGroup: 2,
    },
  ];

  for (const p of patterns) {
    const match = q.match(p.regex);
    if (match) {
      const s = cleanEntityToken(match[p.studentGroup]);
      const c = cleanEntityToken(match[p.companyGroup]);
      if (s && !QUESTION_STOP_WORDS.has(s.toLowerCase())) {
        targetStudent = s;
      }
      if (c && !QUESTION_STOP_WORDS.has(normalizeCompanyName(c))) {
        targetCompany = normalizeCompanyName(c) || c;
      }
      if (targetStudent || targetCompany) break;
    }
  }

  // Fallback for company name after "for [the] X"
  if (!targetCompany) {
    const compMatch = q.match(/\bfor\s+(?:the\s+)?([A-Z][A-Za-z0-9&.'-]*(?:\s+[A-Z][A-Za-z0-9&.'-]*)?)(?:\s+(?:drive|campus|placement|internship|role|program|policy|hiring))?/);
    if (compMatch) {
      const cand = normalizeCompanyName(compMatch[1]);
      if (cand && !QUESTION_STOP_WORDS.has(cand)) {
        targetCompany = cand;
      }
    }
  }

  // Fallback for student name
  if (!targetStudent) {
    const studMatch = q.match(/\b(?:does|is|can|for)\s+([A-Z][a-z]{1,20}(?:\s+[A-Z][a-z]{1,20})?)\b/);
    if (studMatch) {
      const cand = cleanEntityToken(studMatch[1]);
      if (cand && !QUESTION_STOP_WORDS.has(cand.toLowerCase()) && normalizeCompanyName(cand) !== targetCompany) {
        targetStudent = cand;
      }
    }
  }

  return { targetStudent, targetCompany };
}

function isLikelyPersonName(raw: string): boolean {
  const cleaned = cleanEntityToken(raw);
  if (!cleaned || cleaned.length < 2 || cleaned.length > 40) return false;
  if (/\d/.test(cleaned)) return false;
  const parts = cleaned.split(/\s+/);
  if (parts.length > 3) return false;
  return parts.every((p) => {
    const low = p.toLowerCase();
    return /^[a-zA-Z.'-]+$/.test(p) && !NON_NAME_WORDS.has(low);
  });
}

export function extractDocCompanies(text: string): string[] {
  const found = new Set<string>();
  const patterns = [
    // "Nexa drive policy (final): ..." or "Apex Corp hiring criteria:"
    /^([A-Z][A-Za-z0-9&.'-]*(?:\s+[A-Z][A-Za-z0-9&.'-]*){0,2})\s+(?:campus\s+)?(?:placement\s+|hiring\s+|recruitment\s+)?(?:drive|policy|criteria|eligibility|internship|program|corrigendum|addendum|notice|circular|revised\s+policy|draft\s+policy|final\s+policy)\b/gi,
    // "Policy (final) - Nexa:" or "Official policy update for Nexa:"
    /(?:policy|criteria|corrigendum|addendum|update|correction|notice|circular|requirements)\s*(?:\([^)]*\))?\s*(?:for|[-–—:])\s*(?:the\s+)?([A-Z][A-Za-z0-9&.'-]*(?:\s+[A-Z][A-Za-z0-9&.'-]*){0,2})(?=\s*(?:drive|campus|placement|hiring|internship|program|role|policy|[:.,;(-]|$))/gi,
    // "Official correction (Nexa): ..."
    /\(\s*([A-Z][A-Za-z0-9&.'-]*(?:\s+[A-Z][A-Za-z0-9&.'-]*)?)\s*(?:drive|policy|hiring)?\s*\)/gi,
    // "Company: Nexa"
    /\b(?:company|employer|recruiter|drive|organization)\s*:\s*([A-Z][A-Za-z0-9&.'-]*(?:\s+[A-Za-z0-9&.'-]*){0,2})(?=[,.;:\n]|$)/gi,
    // "Message from a senior: Nexa now needs ..."
    /:\s*([A-Z][A-Za-z0-9&.'-]*)\s+(?:now\s+)?(?:needs|requires|set|sets|updated|changed|raises|raised|accepts|accepting|is\s+hiring|has\s+a\s+cutoff|drive|policy)/g,
  ];

  for (const regex of patterns) {
    let match: RegExpExecArray | null;
    while ((match = regex.exec(text)) !== null) {
      const raw = cleanEntityToken(match[1]);
      if (!raw) continue;
      const low = raw.toLowerCase();
      if (NON_NAME_WORDS.has(low)) continue;
      const norm = normalizeCompanyName(raw);
      if (norm && norm.length >= 2 && !NON_NAME_WORDS.has(norm) && !QUESTION_STOP_WORDS.has(norm)) {
        found.add(norm);
      }
    }
  }

  return [...found];
}

export function extractDocStudents(text: string): string[] {
  const found = new Set<string>();
  const patterns = [
    // "Official transcript, Asha: CGPA 7.2."
    /,\s*([A-Z][a-zA-Z.'-]*(?:\s+[A-Z][a-zA-Z.'-]*)?)\s*(?:\([^)]*\))?\s*:/g,
    // "Exam cell record for Asha:" or "Correction for Rohan Verma:"
    /\b(?:transcript|record|marksheet|grade\s*sheet|grade\s*card|certificate|correction|addendum|corrigendum|update|revision|re-evaluation|report|profile|summary|note|memo|status|enrollment|clearance|notice|letter)\s+(?:for|of|regarding|re)\s+([A-Z][a-zA-Z.'-]*(?:\s+[A-Z][a-zA-Z.'-]*)?)(?=\s*[:.,;(-]|$)/gi,
    // "Student: Asha" or "Candidate: Rohan Nair"
    /\b(?:student|candidate|applicant|name)\s*(?:name)?\s*:\s*([A-Z][a-zA-Z.'-]*(?:\s+[A-Z][a-zA-Z.'-]*)?)(?=\s*[,.;:\n(]|$)/gi,
    // "Asha's transcript:" / "Rohan's CGPA is 8.5"
    /\b([A-Z][a-z]{1,20}(?:\s+[A-Z][a-z]{1,20})?)['’]s\s+(?:transcript|record|cgpa|gpa|backlog|backlogs|percentage|branch|degree|graduation|academic|disciplinary|status|marks|profile|grade|score|re-evaluation)/g,
    // "Asha: CGPA 7.2" (at start or after separator)
    /(?:^|[.;\n]\s*)([A-Z][a-z]{1,20}(?:\s+[A-Z][a-z]{1,20})?)\s*:\s*(?:cgpa|gpa|no\s+active|zero\s+active|\d+\s+active|active\s+backlog|backlog|branch|degree|b\.?tech|m\.?tech|graduat|batch|percentage|good\s+academic|probation)/gi,
    // "Asha has a CGPA of 7.2" / "Rohan graduated in 2026"
    /(?:^|[.;\n]\s*|:\s*)([A-Z][a-z]{1,20}(?:\s+[A-Z][a-z]{1,20})?)\s+(?:has|holds|scored|earned|obtained|maintained|received|graduated|graduates|is\s+(?:currently\s+)?(?:in|enrolled|pursuing|on\s+probation|graduating|a\s+b\.?tech|a\s+m\.?tech|a\s+student)|was\s+(?:placed|suspended|cleared)|cleared\s+(?:all|her|his|their))/g,
    // "(Student: Asha)" or "(Asha)"
    /\(\s*(?:student\s*:\s*)?([A-Z][a-z]{1,20}(?:\s+[A-Z][a-z]{1,20})?)\s*\)/g,
  ];

  for (const regex of patterns) {
    let match: RegExpExecArray | null;
    while ((match = regex.exec(text)) !== null) {
      const raw = cleanEntityToken(match[1]);
      if (isLikelyPersonName(raw)) {
        found.add(normalizePersonName(raw));
      }
    }
  }

  return [...found];
}

export function matchCompanyEntity(
  text: string,
  targetCompany: string | null,
  extractedCompanies: string[],
  isPolicyDoc: boolean
): MatchStrength {
  if (!targetCompany) return 'none';

  const normTarget = normalizeCompanyName(targetCompany);
  if (!normTarget) return 'none';

  const lowerText = text.toLowerCase();
  const targetRegex = new RegExp(`\\b${escapeRegExp(normTarget)}\\b`, 'i');
  if (targetRegex.test(lowerText)) {
    return 'exact';
  }

  // Check multi-word partial overlap
  const targetTokens = normTarget.split(/\s+/).filter((t) => t.length >= 2);
  if (targetTokens.length > 1) {
    const anyTokenMatch = targetTokens.some((tok) => new RegExp(`\\b${escapeRegExp(tok)}\\b`, 'i').test(lowerText));
    if (anyTokenMatch) {
      return 'partial';
    }
  }

  // Check if the document explicitly names a DIFFERENT company
  const otherCompanies = extractedCompanies.filter((c) => c !== normTarget && !c.includes(normTarget) && !normTarget.includes(c));
  if (otherCompanies.length > 0 && isPolicyDoc) {
    return 'mismatch';
  }

  if (otherCompanies.length > 0) {
    return 'mismatch';
  }

  return 'none';
}

export function matchStudentEntity(
  text: string,
  targetStudent: string | null,
  extractedStudents: string[],
  targetCompany: string | null
): MatchStrength {
  if (!targetStudent) return 'none';

  const normTarget = normalizePersonName(targetStudent);
  const targetParts = normTarget.split(/\s+/).filter((p) => p.length >= 2);
  const targetFirst = targetParts[0];
  const lowerText = text.toLowerCase();
  const normCompany = targetCompany ? normalizeCompanyName(targetCompany) : null;

  // Full exact match
  if (new RegExp(`\\b${escapeRegExp(normTarget)}\\b`, 'i').test(lowerText)) {
    return 'exact';
  }

  // Check extracted student tokens for full/partial match (e.g., question "Asha" matches doc "Asha Nair", or vice versa)
  const filteredExtracted = extractedStudents.filter((s) => s !== normCompany);
  for (const s of filteredExtracted) {
    const sParts = s.split(/\s+/);
    if (s === normTarget) return 'exact';
    if (targetParts.length > 1 && sParts.length === 1 && sParts[0] === targetFirst) {
      return 'partial';
    }
    if (targetParts.length === 1 && sParts.length > 1 && sParts[0] === targetFirst) {
      return 'partial';
    }
    // Check last name match only if single token matches
    if (targetParts.length > 1 && sParts.length > 1 && sParts[0] === targetParts[0] && sParts[sParts.length - 1] === targetParts[targetParts.length - 1]) {
      return 'exact';
    }
  }

  // If the text clearly names a different student in a student record slot -> mismatch!
  if (filteredExtracted.length > 0) {
    return 'mismatch';
  }

  // First name mention anywhere with boundary (only if target has >= 2 parts and no mismatch found)
  if (targetParts.length > 1 && targetFirst && new RegExp(`\\b${escapeRegExp(targetFirst)}\\b`, 'i').test(lowerText)) {
    return 'partial';
  }

  return 'none';
}
