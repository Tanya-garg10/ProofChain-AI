export type Decision = 'eligible' | 'ineligible' | 'insufficient_info';

export interface ContextWarDocument {
  id: string;
  text: string;
}

export interface ContextWarRequest {
  case_id: string;
  question: string;
  documents: ContextWarDocument[];
}

export interface ContextWarResponse {
  case_id: string;
  decision: Decision;
  evidence: string[];
}

export type DocumentCategory =
  | 'policy_final'
  | 'policy_correction'
  | 'policy_draft'
  | 'policy_superseded'
  | 'policy_unverified'
  | 'record_official'
  | 'record_correction'
  | 'record_superseded'
  | 'claim_unverified'
  | 'prompt_injection'
  | 'irrelevant';

export type AuthorityLevel =
  | 'authoritative'
  | 'superseded'
  | 'draft'
  | 'unverified'
  | 'untrusted';

export type RequirementField =
  | 'cgpa'
  | 'active_backlogs'
  | 'total_backlogs'
  | 'graduation_year'
  | 'degree'
  | 'branch'
  | 'percentage'
  | 'tenth_percentage'
  | 'twelfth_percentage'
  | 'academic_status'
  | 'standing_disciplinary'
  | 'internship_experience'
  | 'custom_flag';

export type ComparisonOp = 'gte' | 'gt' | 'lte' | 'lt' | 'eq' | 'neq' | 'in' | 'not_in';

export interface EligibilityRequirement {
  id: string;
  field: RequirementField;
  label: string;
  op: ComparisonOp;
  value: number | string | string[] | boolean;
  sourceDocId: string;
  rawClause: string;
}

export interface ExtractedFact {
  field: RequirementField;
  value: number | string | boolean;
  sourceDocId: string;
  authorityRank: number;
  versionRank: number;
  dateScore: number;
  isCorrection: boolean;
  isOfficial: boolean;
  isSupersededMarker: boolean;
  rawSnippet: string;
  subjectMatch: 'exact' | 'partial' | 'none' | 'mismatch';
}

export interface ClassifiedDocument {
  id: string;
  text: string;
  sanitizedText: string;
  category: DocumentCategory;
  authorityLevel: AuthorityLevel;
  authorityRank: number;
  versionRank: number;
  dateScore: number;
  isPolicy: boolean;
  isStudentRecord: boolean;
  isOfficial: boolean;
  isCorrection: boolean;
  isDraft: boolean;
  isSuperseded: boolean;
  hasPromptInjection: boolean;
  injectionPatterns: string[];
  companyMatch: 'exact' | 'partial' | 'none' | 'mismatch';
  studentMatch: 'exact' | 'partial' | 'none' | 'mismatch';
  mentionedEntities: {
    companies: string[];
    students: string[];
  };
  selected: boolean;
  reason: string;
  extractedRequirements: EligibilityRequirement[];
  extractedFacts: ExtractedFact[];
}

export interface RequirementEvaluation {
  requirement: EligibilityRequirement;
  status: 'met' | 'failed' | 'missing' | 'conflict';
  winningFact?: ExtractedFact;
  conflictingFacts?: ExtractedFact[];
  supersededFacts?: ExtractedFact[];
  explanation: string;
}

export interface ConflictRecord {
  type: 'policy_conflict' | 'fact_conflict';
  field: string;
  description: string;
  docIds: string[];
}

export interface AnalysisTrace {
  question: string;
  targetStudent: string | null;
  targetCompany: string | null;
  activePolicyIds: string[];
  policyConflict: ConflictRecord | null;
  requirements: EligibilityRequirement[];
  evaluations: RequirementEvaluation[];
  conflicts: ConflictRecord[];
  classifiedDocuments: ClassifiedDocument[];
  explanation: string;
  engineMode: 'deterministic' | 'hybrid_gemini_verified';
  geminiNote?: string;
  processingMs: number;
}

export interface DetailedVerificationResult {
  response: ContextWarResponse;
  trace: AnalysisTrace;
}

export interface TestCaseFixture {
  id: string;
  title: string;
  category: string;
  description: string;
  request: ContextWarRequest;
  expectedDecision: Decision;
  expectedEvidence: string[];
  expectValidationError?: boolean;
}
