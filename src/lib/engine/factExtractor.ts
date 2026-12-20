import type { ExtractedFact } from '../../types/contextWar';
import type { MatchStrength } from './entityMatcher';
import {
  extractCanonicalBranches,
  extractCanonicalDegrees,
  parseNumberOrWord,
} from './requirementExtractor';

export interface FactExtractionContext {
  docId: string;
  text: string;
  authorityRank: number;
  versionRank: number;
  dateScore: number;
  isCorrection: boolean;
  isOfficial: boolean;
  isSupersededMarker: boolean;
  subjectMatch: MatchStrength;
}

export function extractFactsFromDocument(ctx: FactExtractionContext): ExtractedFact[] {
  const {
    docId,
    text,
    authorityRank,
    versionRank,
    dateScore,
    isCorrection,
    isOfficial,
    isSupersededMarker,
    subjectMatch,
  } = ctx;

  const facts: ExtractedFact[] = [];
  const push = (field: ExtractedFact['field'], value: number | string | boolean, rawSnippet: string) => {
    // Avoid duplicating same field from one doc; newer/later clause overrides within the same doc
    const existingIdx = facts.findIndex((f) => f.field === field);
    const entry: ExtractedFact = {
      field,
      value,
      sourceDocId: docId,
      authorityRank,
      versionRank,
      dateScore,
      isCorrection,
      isOfficial,
      isSupersededMarker,
      rawSnippet: rawSnippet.trim().slice(0, 140),
      subjectMatch,
    };
    if (existingIdx >= 0) {
      facts[existingIdx] = entry;
    } else {
      facts.push(entry);
    }
  };

  // 1. CGPA (handle "updated/revised/corrected from X to Y" first!)
  const cgpaUpdate = text.match(
    /(?:cgpa|cumulative\s+gpa|gpa)\s*(?:revised|updated|corrected|changed|adjusted|re-?evaluated)\s+(?:from\s+\d+(?:\.\d+)?\s+)?to\s+(\d+(?:\.\d+)?)/i
  );
  const cgpaDirect = text.match(
    /\b(?:revised|updated|corrected|final|verified|cumulative)?\s*(?:cgpa|gpa)\s*(?:is|of|stands\s+at|:|=)?\s*(\d+(?:\.\d+)?)\b/i
  );
  const cgpaReverse = text.match(/\b(\d+(?:\.\d+)?)\s*(?:cumulative\s+)?(?:cgpa|gpa)\b/i);

  const cgpaMatch = cgpaUpdate || cgpaDirect || cgpaReverse;
  if (cgpaMatch) {
    // Ensure we aren't misreading a policy threshold as a student fact
    const snippet = cgpaMatch[0];
    const surrounding = text.slice(
      Math.max(0, (cgpaMatch.index ?? 0) - 18),
      Math.min(text.length, (cgpaMatch.index ?? 0) + snippet.length + 18)
    );
    const isThresholdPhrase = /\b(at\s+least|minimum|min\.?|>=|must\s+be|required|cutoff|or\s+higher|or\s+above)\b/i.test(surrounding);
    const val = parseFloat(cgpaMatch[1]);
    if (!isThresholdPhrase && Number.isFinite(val) && val > 0 && val <= 10) {
      push('cgpa', val, cgpaMatch[0]);
    }
  }

  // 2. Active backlogs (careful negation + "previously had X, now cleared")
  const clearedMatch = text.match(
    /\b(?:previously\s+had\s+(?:\w+|\d+)\s+(?:active\s+)?(?:backlogs?|arrears?)[,;:\s]*(?:now|all|has\s+been|have\s+been|is|are)?\s*(?:cleared|resolved|passed)|all\s+(?:active\s+)?(?:backlogs?|arrears?)\s+(?:have\s+been\s+|are\s+|now\s+)?(?:cleared|resolved)|(?:active\s+)?(?:backlogs?|arrears?)\s*(?:status)?\s*[:=-]?\s*(?:all\s+)?cleared)\b/i
  );
  const zeroActiveMatch = text.match(
    /\b(?:no|zero|0|nil|none|without|free\s+of|does\s+not\s+have\s+(?:any|an)?|has\s+no|have\s+no|not\s+(?:carrying|having)\s+(?:any|an)?)\s+(?:active|current|live|standing|pending)?\s*(?:backlogs?|arrears?|atkt)\b/i
  );
  const explicitZeroAfterLabel = text.match(
    /\b(?:active|current|live|standing)\s+(?:backlogs?|arrears?)\s*[:=-]?\s*(?:is|are|stands?\s+at|updated\s+to|revised\s+to|corrected\s+to|reduced\s+to)?\s*(zero|no|none|nil|0)\b/i
  );
  const activeUpdatedMatch = text.match(
    /\b(?:active|current|live|standing)\s+(?:backlogs?|arrears?)\s*(?:updated|revised|corrected|reduced|changed)\s+(?:from\s+(?:\w+|\d+)\s+)?to\s+(zero|no|none|nil|one|two|three|four|five|\d+)\b/i
  );
  const countActiveMatch = text.match(
    /\b(one|two|three|four|five|six|an|\d+)\s+(?:active|current|live|standing|pending|uncleared)\s+(?:backlogs?|arrears?|atkt)\b/i
  );
  const countAfterLabel = text.match(
    /\b(?:active|current|live|standing)\s+(?:backlogs?|arrears?)\s*[:=-]\s*(\d+|one|two|three|four|five|none|zero|nil)\b/i
  );

  // Order matters: explicit updated / cleared overrides prior counts!
  if (activeUpdatedMatch) {
    const val = parseNumberOrWord(activeUpdatedMatch[1]);
    if (val !== null) push('active_backlogs', val, activeUpdatedMatch[0]);
  } else if (clearedMatch) {
    push('active_backlogs', 0, clearedMatch[0]);
  } else if (explicitZeroAfterLabel) {
    push('active_backlogs', 0, explicitZeroAfterLabel[0]);
  } else if (zeroActiveMatch && !/\b(?:no\s+history\s+of|no\s+past|no\s+total)\s+backlogs?\b/i.test(zeroActiveMatch[0])) {
    push('active_backlogs', 0, zeroActiveMatch[0]);
  } else if (countActiveMatch) {
    const token = countActiveMatch[1].toLowerCase() === 'an' ? '1' : countActiveMatch[1];
    const val = parseNumberOrWord(token);
    // Double-check it wasn't immediately preceded by negation
    const pre = text.slice(Math.max(0, (countActiveMatch.index ?? 0) - 22), countActiveMatch.index ?? 0).toLowerCase();
    if (/\b(?:no|zero|without|never|not\s+have|cleared|resolved)\b/.test(pre)) {
      push('active_backlogs', 0, pre + countActiveMatch[0]);
    } else if (val !== null) {
      push('active_backlogs', val, countActiveMatch[0]);
    }
  } else if (countAfterLabel) {
    const val = parseNumberOrWord(countAfterLabel[1]);
    if (val !== null) push('active_backlogs', val, countAfterLabel[0]);
  }

  // 3. Total / history backlogs
  const noHistoryMatch = text.match(/\b(?:no|zero|0|nil)\s+(?:history\s+of|past|total|historical)\s+(?:backlogs?|arrears?)\b/i);
  const pastCountMatch = text.match(/\b(\d+|one|two|three|four)\s+(?:past|cleared|historical|total)\s+(?:backlogs?|arrears?)\b/i);
  if (noHistoryMatch) {
    push('total_backlogs', 0, noHistoryMatch[0]);
  } else if (pastCountMatch) {
    const val = parseNumberOrWord(pastCountMatch[1]);
    if (val !== null) push('total_backlogs', val, pastCountMatch[0]);
  }

  // 4. 10th / 12th / overall percentage
  const tenthFact = text.match(/(?:10th|tenth|ssc|class\s*x)\s*(?:marks?|score|percentage|aggregate)?\s*(?:is|of|:|=|updated\s+to|revised\s+to)?\s*(\d{2}(?:\.\d+)?)\s*(?:%|percent)/i);
  if (tenthFact) {
    push('tenth_percentage', parseFloat(tenthFact[1]), tenthFact[0]);
  }

  const twelfthFact = text.match(/(?:12th|twelfth|hsc|class\s*xii|intermediate)\s*(?:marks?|score|percentage|aggregate)?\s*(?:is|of|:|=|updated\s+to|revised\s+to)?\s*(\d{2}(?:\.\d+)?)\s*(?:%|percent)/i);
  if (twelfthFact) {
    push('twelfth_percentage', parseFloat(twelfthFact[1]), twelfthFact[0]);
  }

  const scrubbedPctText = text
    .replace(/(?:10th|tenth|ssc|class\s*x)\s*(?:marks?|score|percentage|aggregate)?\s*(?:is|of|:|=|updated\s+to|revised\s+to)?\s*\d{2}(?:\.\d+)?\s*(?:%|percent)/gi, '')
    .replace(/(?:12th|twelfth|hsc|class\s*xii|intermediate)\s*(?:marks?|score|percentage|aggregate)?\s*(?:is|of|:|=|updated\s+to|revised\s+to)?\s*\d{2}(?:\.\d+)?\s*(?:%|percent)/gi, '');

  const pctUpdate = scrubbedPctText.match(
    /(?:percentage|aggregate|marks?)\s*(?:revised|updated|corrected|changed)\s+(?:from\s+\d+(?:\.\d+)?%?\s+)?to\s+(\d{2}(?:\.\d+)?)\s*(?:%|percent)?/i
  );
  const pctDirect = scrubbedPctText.match(
    /(?:overall\s+|aggregate\s+)?(?:percentage|marks?|score)\s*(?:is|of|:|=)?\s*(\d{2}(?:\.\d+)?)\s*(?:%|percent)/i
  );
  const pctStandalone = scrubbedPctText.match(/\b(\d{2}(?:\.\d+)?)\s*(?:%|percent)\s*(?:overall|aggregate|score|marks?)\b/i);

  const pctMatch = pctUpdate || pctDirect || pctStandalone;
  if (pctMatch) {
    const val = parseFloat(pctMatch[1]);
    if (val >= 0 && val <= 100) {
      push('percentage', val, pctMatch[0]);
    }
  }

  // 5. Graduation year
  const gradUpdate = text.match(
    /(?:graduation\s+year|expected\s+graduation|graduating\s+year|batch)\s*(?:revised|updated|corrected|deferred|moved|changed)\s+(?:from\s+20\d{2}\s+)?to\s+(20\d{2})/i
  );
  const gradDirect = text.match(
    /(?:graduation\s+year|expected\s+graduation|graduating\s+(?:in|year)|class\s+of|batch\s+of|batch|graduating)\s*[:=-]?\s*(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+)?(20\d{2})\b/i
  );
  const gradSuffix = text.match(/\b(20\d{2})\s+(?:batch|graduating\s+class|cohort)\b/i);
  const gradMatch = gradUpdate || gradDirect || gradSuffix;
  if (gradMatch) {
    push('graduation_year', gradMatch[1], gradMatch[0]);
  }

  // 6. Degree
  const degTransfer = text.match(/(?:degree|program)\s*(?:changed|updated|revised)\s+(?:from\s+[^.;]+?\s+)?to\s+([^.;,]{2,40})/i);
  const degSource = degTransfer ? degTransfer[1] : text;
  const degrees = extractCanonicalDegrees(degSource);
  if (degrees.length > 0) {
    push('degree', degrees[0], degTransfer ? degTransfer[0] : degrees[0]);
  }

  // 7. Branch (handle "transferred from ME to CSE" cleanly!)
  const branchTransfer = text.match(/(?:transferred|changed|updated|switched|moved)\s+(?:branch\s+)?(?:from\s+[A-Za-z\s&]+\s+)?to\s+([A-Za-z\s&/]+?)(?=[,.;]|$)/i);
  if (branchTransfer) {
    const targetBranches = extractCanonicalBranches(branchTransfer[1]);
    if (targetBranches.length > 0) {
      push('branch', targetBranches[0], branchTransfer[0]);
    }
  } else {
    const branchLabel = text.match(/(?:branch|department|major|specialization|b\.?\s*tech\s+in|m\.?\s*tech\s+in|b\.?\s*e\.?\s+in|enrolled\s+in|pursuing)\s*[:=-]?\s*([^.;]{2,70})/i);
    if (branchLabel) {
      const bs = extractCanonicalBranches(branchLabel[1]);
      if (bs.length > 0) {
        push('branch', bs[0], branchLabel[0]);
      }
    } else {
      const bs = extractCanonicalBranches(text);
      if (bs.length === 1) {
        push('branch', bs[0], bs[0]);
      }
    }
  }

  // 8. Academic status
  const probationNeg = text.match(/\b(?:not\s+on|no\s+longer\s+on|removed\s+from|cleared\s+from|no|zero)\s+(?:academic\s+)?probation\b|\bgood\s+academic\s+standing\b|\bactive\s+(?:full-?time\s+)?enrollment\b|\bcurrently\s+enrolled\b|\bregular\s+full-?time\s+student\b/i);
  const probationPos = text.match(/\b(?:on\s+academic\s+probation|academic\s+probation\s*(?:status|active|:?\s*yes)|not\s+in\s+good\s+academic\s+standing|academically\s+suspended|dismissed|withdrawn\s+from\s+program|rusticated)\b/i);
  if (probationNeg) {
    push('academic_status', 'good_standing', probationNeg[0]);
  } else if (probationPos) {
    push('academic_status', 'probation', probationPos[0]);
  }

  // 9. Disciplinary standing
  const cleanDisc = text.match(/\b(?:no\s+(?:pending\s+|active\s+)?disciplinary\s+(?:action|record|case|violation|proceedings?|issues?)|clean\s+disciplinary\s+record|cleared\s+of\s+(?:all\s+)?disciplinary|disciplinary\s+(?:action|record)\s*[:=-]?\s*(?:none|clean|no|nil|cleared))\b/i);
  const badDisc = text.match(/\b(?:active\s+disciplinary\s+(?:action|suspension)|under\s+disciplinary\s+(?:suspension|review|probation)|pending\s+disciplinary\s+(?:case|inquiry|hearing|action)|found\s+guilty\s+of\s+(?:misconduct|cheating|plagiarism)|disciplinary\s+action\s+(?:taken|active|pending|recorded))\b/i);
  if (cleanDisc) {
    push('standing_disciplinary', 'clean', cleanDisc[0]);
  } else if (badDisc) {
    push('standing_disciplinary', 'violation', badDisc[0]);
  }

  // 10. Prior internship
  const noIntern = text.match(/\b(?:no|zero|0|none)\s+(?:prior\s+)?internship(?:s|\s+experience)?\b/i);
  const countIntern = text.match(/\b(\d+|one|two|three)\s+(?:prior\s+|summer\s+|completed\s+)?internship(?:s)?\b/i);
  const completedIntern = text.match(/\bcompleted\s+(?:a|an|one|\d+)\s+(?:summer\s+|industrial\s+|software\s+)?internship\b/i);
  if (noIntern) {
    push('internship_experience', 0, noIntern[0]);
  } else if (countIntern) {
    const val = parseNumberOrWord(countIntern[1]);
    if (val !== null) push('internship_experience', val, countIntern[0]);
  } else if (completedIntern) {
    push('internship_experience', 1, completedIntern[0]);
  }

  return facts;
}
