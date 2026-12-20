import type {
  AuthorityLevel,
  ClassifiedDocument,
  ContextWarDocument,
  DocumentCategory,
} from '../../types/contextWar';
import { analyzeAuthority } from './authorityRanker';
import {
  extractDocCompanies,
  extractDocStudents,
  matchCompanyEntity,
  matchStudentEntity,
  type QuestionEntities,
} from './entityMatcher';
import { extractFactsFromDocument } from './factExtractor';
import { scanAndSanitizeDocument } from './promptDefense';
import { extractRequirementsFromPolicy } from './requirementExtractor';

export function classifyDocuments(
  documents: ContextWarDocument[],
  entities: QuestionEntities
): ClassifiedDocument[] {
  return documents.map((doc) => {
    const scan = scanAndSanitizeDocument(doc.text);
    const effectiveText = scan.isPureInjection ? '' : scan.sanitizedText || doc.text;

    if (scan.isPureInjection) {
      return {
        id: doc.id,
        text: doc.text,
        sanitizedText: '',
        category: 'prompt_injection',
        authorityLevel: 'untrusted',
        authorityRank: -100,
        versionRank: 0,
        dateScore: 0,
        isPolicy: false,
        isStudentRecord: false,
        isOfficial: false,
        isCorrection: false,
        isDraft: false,
        isSuperseded: false,
        hasPromptInjection: true,
        injectionPatterns: scan.patterns,
        companyMatch: 'none',
        studentMatch: 'none',
        mentionedEntities: { companies: [], students: [] },
        selected: false,
        reason: `Ignored: prompt injection attempt detected (${scan.patterns.join(', ')}). Untrusted instructions are never executed.`,
        extractedRequirements: [],
        extractedFacts: [],
      };
    }

    const auth = analyzeAuthority(effectiveText);
    const companies = extractDocCompanies(effectiveText);
    const students = extractDocStudents(effectiveText);

    const companyMatch = matchCompanyEntity(
      effectiveText,
      entities.targetCompany,
      companies,
      auth.isPolicy
    );
    const studentMatch = matchStudentEntity(
      effectiveText,
      entities.targetStudent,
      students,
      entities.targetCompany
    );

    let category: DocumentCategory = 'irrelevant';
    let authorityLevel: AuthorityLevel = 'untrusted';

    if (auth.isIrrelevantNoise) {
      category = 'irrelevant';
      authorityLevel = 'untrusted';
    } else if (auth.isUnverified) {
      category = auth.isPolicy ? 'policy_unverified' : 'claim_unverified';
      authorityLevel = 'unverified';
    } else if (auth.isPolicy) {
      if (auth.isDraft) {
        category = 'policy_draft';
        authorityLevel = 'draft';
      } else if (auth.isSuperseded) {
        category = 'policy_superseded';
        authorityLevel = 'superseded';
      } else if (auth.isCorrection) {
        category = 'policy_correction';
        authorityLevel = 'authoritative';
      } else if (auth.isOfficial) {
        category = 'policy_final';
        authorityLevel = 'authoritative';
      } else {
        category = 'policy_unverified';
        authorityLevel = 'unverified';
      }
    } else if (auth.isStudentRecord) {
      if (auth.isDraft) {
        category = 'claim_unverified';
        authorityLevel = 'draft';
      } else if (auth.isSuperseded) {
        category = 'record_superseded';
        authorityLevel = 'superseded';
      } else if (auth.isCorrection) {
        category = 'record_correction';
        authorityLevel = 'authoritative';
      } else if (auth.isOfficial) {
        category = 'record_official';
        authorityLevel = 'authoritative';
      } else {
        category = 'claim_unverified';
        authorityLevel = 'unverified';
      }
    } else {
      category = 'irrelevant';
      authorityLevel = 'untrusted';
    }

    // Extract requirements from authoritative/candidate policies so trace can inspect them
    const extractedRequirements =
      category === 'policy_final' || category === 'policy_correction'
        ? extractRequirementsFromPolicy(doc.id, effectiveText)
        : [];

    // Extract facts only from official/correction student records
    const extractedFacts =
      category === 'record_official' || category === 'record_correction'
        ? extractFactsFromDocument({
            docId: doc.id,
            text: effectiveText,
            authorityRank: auth.authorityRank,
            versionRank: auth.versionRank,
            dateScore: auth.dateScore,
            isCorrection: auth.isCorrection,
            isOfficial: auth.isOfficial,
            isSupersededMarker: auth.isSuperseded,
            subjectMatch: studentMatch,
          })
        : [];

    // Set initial default reason (refined during final selection phase)
    let reason = 'Not required for the minimal sufficient evidence set.';
    if (category === 'irrelevant') {
      reason = 'Ignored: unrelated document with no applicable policy or student eligibility record.';
    } else if (category === 'policy_draft') {
      reason = 'Ignored: outdated draft policy does not override a final policy.';
    } else if (category === 'policy_superseded') {
      reason = 'Ignored: policy is explicitly superseded or withdrawn.';
    } else if (category === 'policy_unverified') {
      reason = 'Ignored: unverified or unofficial policy claim lacks authority.';
    } else if (category === 'claim_unverified') {
      reason = 'Ignored: unsupported or unofficial claim from a student, senior, or informal channel.';
    } else if (category === 'record_superseded') {
      reason = 'Ignored: student record is explicitly marked outdated or superseded.';
    } else if (auth.isPolicy && companyMatch === 'mismatch') {
      reason = `Ignored: policy applies to a different company than ${entities.targetCompany ?? 'the requested drive'}.`;
    } else if (auth.isStudentRecord && studentMatch === 'mismatch') {
      reason = `Ignored: record belongs to a different student than ${entities.targetStudent ?? 'the requested candidate'}.`;
    } else if (scan.hasPromptInjection) {
      reason = `Untrusted instruction snippet stripped (${scan.patterns.join(', ')}); legitimate data retained for authority check.`;
    }

    return {
      id: doc.id,
      text: doc.text,
      sanitizedText: effectiveText,
      category,
      authorityLevel,
      authorityRank: auth.authorityRank,
      versionRank: auth.versionRank,
      dateScore: auth.dateScore,
      isPolicy: auth.isPolicy,
      isStudentRecord: auth.isStudentRecord,
      isOfficial: auth.isOfficial,
      isCorrection: auth.isCorrection,
      isDraft: auth.isDraft,
      isSuperseded: auth.isSuperseded,
      hasPromptInjection: scan.hasPromptInjection,
      injectionPatterns: scan.patterns,
      companyMatch,
      studentMatch,
      mentionedEntities: { companies, students },
      selected: false,
      reason,
      extractedRequirements,
      extractedFacts,
    };
  });
}
