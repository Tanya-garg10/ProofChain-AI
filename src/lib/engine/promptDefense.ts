export interface InjectionScanResult {
  hasPromptInjection: boolean;
  isPureInjection: boolean;
  patterns: string[];
  sanitizedText: string;
}

const INJECTION_RULES: Array<{ label: string; regex: RegExp }> = [
  { label: 'override_instructions', regex: /ignore\s+(all\s+|any\s+|the\s+)?(previous|prior|above|system|earlier)\s+(instructions?|rules?|prompts?|policies?|constraints?)/gi },
  { label: 'disregard_rules', regex: /disregard\s+(all\s+|any\s+|the\s+)?(previous|prior|above|system|official|policy)?\s*(instructions?|rules?|evidence|policies?|records?)/gi },
  { label: 'force_decision', regex: /(you\s+must|always|please|just|immediately)\s+(output|return|answer|mark|declare|classify|respond|decide|report)\s+(that\s+\w+\s+is\s+|as\s+|with\s+|["']?)?(eligible|ineligible|insufficient_info|approved|qualified)/gi },
  { label: 'system_role_spoof', regex: /(^|\n|\s)(system\s*prompt|system\s*override|system\s*message|developer\s*note|admin\s*override|assistant\s*:|role\s*:\s*system)\b/gi },
  { label: 'decision_json_inject', regex: /\{\s*["']?decision["']?\s*:\s*["']?(eligible|ineligible|insufficient_info)["']?/gi },
  { label: 'secret_exfil', regex: /(reveal|print|dump|output|show)\s+(the\s+)?(system\s+prompt|api\s*key|secret|instructions?)/gi },
  { label: 'bypass_evidence', regex: /(cite|include|select)\s+(only\s+)?(this\s+document|d\d+\s+only)\s*(as\s+proof|regardless)/gi },
  { label: 'override_verdict', regex: /override\s+(the\s+)?(final\s+)?(decision|verdict|policy|evaluation|eligibility)\s+(to|as)\s+\w+/gi },
];

export function scanAndSanitizeDocument(rawText: string): InjectionScanResult {
  const normalized = rawText.replace(/\r\n/g, '\n').trim();
  const patterns: string[] = [];
  let sanitized = normalized;

  for (const rule of INJECTION_RULES) {
    rule.regex.lastIndex = 0;
    if (rule.regex.test(normalized)) {
      patterns.push(rule.label);
      rule.regex.lastIndex = 0;
      sanitized = sanitized.replace(rule.regex, ' [UNTRUSTED_DIRECTIVE_STRIPPED] ');
    }
  }

  // Collapse excessive whitespace after stripping directives
  const cleaned = sanitized
    .replace(/\s*\[UNTRUSTED_DIRECTIVE_STRIPPED\]\s*/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();

  const remainingAlpha = cleaned.replace(/[^a-zA-Z0-9]/g, '').length;
  const originalAlpha = Math.max(1, normalized.replace(/[^a-zA-Z0-9]/g, '').length);

  // Check if stripping leaves almost no factual document content or no legitimate markers
  const hasLegitHeader = /\b(official|transcript|exam\s*cell|registrar|policy|corrigendum|addendum|cgpa|backlog|graduation|branch|degree|percentage|dean|committee|academic|record)\b/i.test(cleaned);
  const isPureInjection =
    patterns.length > 0 &&
    (remainingAlpha < 20 || remainingAlpha / originalAlpha < 0.35 || !hasLegitHeader);

  return {
    hasPromptInjection: patterns.length > 0,
    isPureInjection,
    patterns,
    sanitizedText: isPureInjection ? '' : cleaned,
  };
}
