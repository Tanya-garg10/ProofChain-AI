import { z } from 'zod';

export const DocumentSchema = z.object({
  id: z
    .string()
    .trim()
    .min(1, 'Document id cannot be empty.')
    .max(64, 'Document id must be 64 characters or fewer.'),
  text: z
    .string()
    .trim()
    .min(1, 'Document text cannot be empty.')
    .max(10000, 'Document text exceeds maximum allowed length (10,000 chars).'),
});

export const ContextWarRequestSchema = z
  .object({
    case_id: z
      .string()
      .trim()
      .min(1, 'case_id is required.')
      .max(128, 'case_id must be 128 characters or fewer.'),
    question: z
      .string()
      .trim()
      .min(1, 'question is required.')
      .max(2000, 'question must be 2,000 characters or fewer.'),
    documents: z
      .array(DocumentSchema)
      .min(1, 'At least one document is required.')
      .max(100, 'Maximum 100 documents supported per request.'),
  })
  .strict()
  .superRefine((data, ctx) => {
    const seen = new Set<string>();
    const duplicates: string[] = [];
    for (const doc of data.documents) {
      if (seen.has(doc.id)) {
        duplicates.push(doc.id);
      } else {
        seen.add(doc.id);
      }
    }
    if (duplicates.length > 0) {
      const uniqueDupes = [...new Set(duplicates)];
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['documents'],
        message: `Duplicate document IDs detected: ${uniqueDupes.join(', ')}. Every document id must be unique.`,
      });
    }
  });

export const DecisionSchema = z.enum(['eligible', 'ineligible', 'insufficient_info']);

export const ContextWarResponseSchema = z
  .object({
    case_id: z.string().min(1),
    decision: DecisionSchema,
    evidence: z
      .array(z.string().min(1))
      .max(5, 'Evidence array must contain at most 5 document IDs.')
      .refine((ids) => new Set(ids).size === ids.length, {
        message: 'Evidence array must not contain duplicate document IDs.',
      }),
  })
  .strict();

export function validateStrictResponse(
  response: unknown,
  validDocIds: Set<string>,
  expectedCaseId: string
): { valid: true; data: z.infer<typeof ContextWarResponseSchema> } | { valid: false; errors: string[] } {
  const parsed = ContextWarResponseSchema.safeParse(response);
  if (!parsed.success) {
    return {
      valid: false,
      errors: parsed.error.issues.map((i) => `${i.path.join('.') || 'root'}: ${i.message}`),
    };
  }

  const errors: string[] = [];
  if (parsed.data.case_id !== expectedCaseId) {
    errors.push(`case_id mismatch: expected "${expectedCaseId}", received "${parsed.data.case_id}".`);
  }

  const keys = Object.keys(response as Record<string, unknown>);
  if (keys.length !== 3 || !keys.includes('case_id') || !keys.includes('decision') || !keys.includes('evidence')) {
    errors.push(`Response must contain exactly case_id, decision, and evidence. Found keys: ${keys.join(', ')}.`);
  }

  for (const id of parsed.data.evidence) {
    if (!validDocIds.has(id)) {
      errors.push(`Invented or unknown document ID in evidence: "${id}".`);
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return { valid: true, data: parsed.data };
}
