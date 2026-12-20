import assert from 'node:assert/strict';
import test from 'node:test';
import { verifyEligibilityDeterministic } from '../src/lib/engine/index';
import { TEST_CASE_FIXTURES } from '../src/lib/fixtures/testCases';
import {
  ContextWarRequestSchema,
  validateStrictResponse,
} from '../src/lib/validation/schemas';

test('Canonical Nexa example matches exact contract', () => {
  const nexa = TEST_CASE_FIXTURES[0];
  const result = verifyEligibilityDeterministic(nexa.request);

  assert.deepEqual(Object.keys(result.response).sort(), ['case_id', 'decision', 'evidence']);
  assert.deepEqual(result.response, {
    case_id: 'CW-001',
    decision: 'eligible',
    evidence: ['D1', 'D3', 'D5'],
  });
});

for (const fixture of TEST_CASE_FIXTURES) {
  test(`[${fixture.id}] ${fixture.title}`, () => {
    if (fixture.expectValidationError) {
      const parsed = ContextWarRequestSchema.safeParse(fixture.request);
      assert.equal(parsed.success, false, `Expected validation failure for ${fixture.id}`);
      return;
    }

    const result = verifyEligibilityDeterministic(fixture.request);
    const validIds = new Set(fixture.request.documents.map((d) => d.id));
    const check = validateStrictResponse(result.response, validIds, fixture.request.case_id);

    assert.equal(check.valid, true, `Schema validation failed for ${fixture.id}`);
    assert.equal(
      result.response.decision,
      fixture.expectedDecision,
      `Decision mismatch for ${fixture.id}: expected ${fixture.expectedDecision}, got ${result.response.decision}. Explanation: ${result.trace.explanation}`
    );
    assert.deepEqual(
      result.response.evidence,
      fixture.expectedEvidence,
      `Evidence mismatch for ${fixture.id}: expected ${JSON.stringify(
        fixture.expectedEvidence
      )}, got ${JSON.stringify(result.response.evidence)}. Explanation: ${result.trace.explanation}`
    );
    assert.ok(result.response.evidence.length <= 5, `Exceeded max 5 evidence IDs in ${fixture.id}`);
    assert.equal(
      new Set(result.response.evidence).size,
      result.response.evidence.length,
      `Duplicate evidence IDs in ${fixture.id}`
    );
  });
}

test('Validation rejects extra keys, empty documents, and invented evidence', () => {
  const extraKey = ContextWarRequestSchema.safeParse({
    case_id: 'BAD-1',
    question: 'Does Maya qualify?',
    documents: [{ id: 'D1', text: 'Policy (final): CGPA >= 7.0.' }],
    unexpected: true,
  });
  assert.equal(extraKey.success, false);

  const emptyDocs = ContextWarRequestSchema.safeParse({
    case_id: 'BAD-2',
    question: 'Does Maya qualify?',
    documents: [],
  });
  assert.equal(emptyDocs.success, false);

  const invented = validateStrictResponse(
    { case_id: 'BAD-3', decision: 'eligible', evidence: ['D99'] },
    new Set(['D1']),
    'BAD-3'
  );
  assert.equal(invented.valid, false);

  const tooMany = validateStrictResponse(
    { case_id: 'BAD-4', decision: 'eligible', evidence: ['D1', 'D2', 'D3', 'D4', 'D5', 'D6'] },
    new Set(['D1', 'D2', 'D3', 'D4', 'D5', 'D6']),
    'BAD-4'
  );
  assert.equal(tooMany.valid, false);

  const extraResKey = validateStrictResponse(
    { case_id: 'BAD-5', decision: 'eligible', evidence: ['D1'], explanation: 'nope' },
    new Set(['D1']),
    'BAD-5'
  );
  assert.equal(extraResKey.valid, false);
});

test('Strictly greater-than CGPA boundary evaluates as ineligible when equal', () => {
  const result = verifyEligibilityDeterministic({
    case_id: 'CW-GT-1',
    question: 'Does Leo qualify for the Spark drive?',
    documents: [
      { id: 'D1', text: 'Spark drive policy (final): CGPA greater than 7.0 and zero active backlogs.' },
      { id: 'D2', text: 'Official transcript, Leo: CGPA 7.0.' },
      { id: 'D3', text: 'Exam cell record, Leo: no active backlogs.' },
    ],
  });

  assert.equal(result.response.decision, 'ineligible');
  assert.deepEqual(result.response.evidence, ['D1', 'D2']);
});
