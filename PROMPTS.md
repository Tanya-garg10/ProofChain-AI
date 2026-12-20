# ProofChain AI — Engineering & Prompt Log

This file records the actual architecture decisions, implementation workflow, verification steps, and executed test results for **ProofChain AI** (Klymb Vibe Code Hackathon — Context War).

## 1. Initial Development Brief

Goal: Build a complete, working eligibility verification agent for the **Context War** problem statement with:
- Strict `POST /api/context-war` endpoint returning strictly `{ case_id, decision, evidence }` (max 5 unique valid IDs).
- Modular deterministic reasoning engine supporting 30-document packets without hardcoding names or demo answers.
- Optional server-side Gemini cross-check (`@google/genai`) with deterministic fallback when no API key is present.
- Zod validation rejecting malformed payloads, extra fields, and duplicate document IDs.
- SaaS-grade frontend featuring Landing Page, Verification Playground, Decision Result Card, Evidence Explorer, and Testing Dashboard.
- 25+ automated tests including the exact Nexa canonical benchmark.

## 2. Key Architecture Decisions

1. **Deterministic-First Hybrid Engine**:
   - The platform's primary decision path (`verifyEligibilityDeterministic`) is 100% deterministic TypeScript—no LLM latency, zero hallucinations, no API key required, and reproducible evidence IDs.
   - Optional Gemini advisory verification (`src/lib/engine/geminiAssistant.ts`) uses `@google/genai` `ai.interactions.create` (`gemini-helium`, `store: false`, structured JSON schema) strictly on the server side as a secondary cross-check; it never overrides validated deterministic invariants.
2. **Runtime Compatibility (AI Studio Preview + Vercel)**:
   - AI Studio serves the full-stack app via Express (`server.ts`) mounting Vite middleware in dev and serving `dist/` in production on port `3000`.
   - `api/context-war.ts` and `vercel.json` provide a direct Vercel serverless endpoint wrapping the exact same shared engine (`src/lib/engine/index.ts`) and Zod schemas (`src/lib/validation/schemas.ts`).
3. **Strict Evidence Contract Separation**:
   - `POST /api/context-war` strictly returns `{ case_id, decision, evidence }` (3 keys only).
   - `POST /api/context-war/analyze` returns `{ response, trace }` so the frontend Evidence Explorer can explain every selected and ignored document without polluting the required API contract.
4. **Equal-Authority Conflict Handling**:
   - `Official transcript`, `Exam cell record`, and `Registrar record` intentionally share the same base `authorityRank` (80) so contradictory records with no correction marker or newer date trigger `insufficient_info` and cite `[policy, docA, docB]`.
   - Explicit corrections (`official correction`, `corrigendum`, `re-evaluation`, `updated official transcript`, `revised policy`) receive higher precedence (`isCorrection: true`, rank 100).
5. **Prompt Injection Defense**:
   - `promptDefense.ts` scans and strips adversarial directives (`ignore previous instructions`, `system override`, `you must output eligible`, etc.) before classification and extraction.

## 3. Actual Implementation Steps

1. Installed `zod` for strict runtime input/output validation.
2. Configured `metadata.json`, `index.html` (`Plus Jakarta Sans`, `DM Sans`, `JetBrains Mono`), and `src/index.css`.
3. Generated hero glass dossier visual asset via `generate_image`.
4. Built `src/types/contextWar.ts` and `src/lib/validation/schemas.ts`.
5. Implemented all 10+ modular engine components in `src/lib/engine/`.
6. Created 26 benchmark fixtures in `src/lib/fixtures/testCases.ts` including the exact Nexa case (`CW-001`), a 30-document noisy packet (`CW-023`), duplicate ID validation (`CW-024`), policy conflict (`CW-025`), and policy corrigendum (`CW-026`).
7. Added `server.ts` (Express + Vite), `api/context-war.ts` (Vercel serverless wrapper), and `vercel.json`.
8. Wrote `tests/engine.test.ts` covering 29 test assertions.
9. Built modular React UI (`Navbar`, `LandingView`, `PlaygroundView`, `DecisionResultCard`, `EvidenceExplorer`, `TestingDashboard`, `Footer`).

## 4. Test Execution Record

Command executed: `npm test` (`tsx --test tests/engine.test.ts`)

- Total tests: 29
- Passed: 29
- Failed: 0
- Verified cases include:
  - Canonical Nexa example (`CW-001`): `eligible`, `["D1", "D3", "D5"]`
  - Low CGPA (`CW-002`), Active backlog (`CW-003`), Outdated draft (`CW-004`), Senior rumor (`CW-005`)
  - Official correction (`CW-006`), Missing CGPA (`CW-007`), Missing backlog (`CW-008`)
  - Equal-authority conflicting records (`CW-009`), Exact CGPA boundary (`CW-010`)
  - Multiple criteria (`CW-011`), Wrong student (`CW-012`), Wrong company (`CW-013`), Campus noise (`CW-014`)
  - Multiple disqualifiers minimal proof (`CW-015`), Updated transcript (`CW-016`), Negation/cleared backlog (`CW-017`)
  - Prompt injection defense (`CW-018`), Graduation year mismatch (`CW-019`), Branch transfer (`CW-020`)
  - Single fact reversal (`CW-021`), Missing disciplinary record (`CW-022`)
  - Full 30-document packet (`CW-023`): `eligible`, `["D14", "D17", "D23"]`
  - Duplicate ID validation rejection (`CW-024`), Policy authority conflict (`CW-025`), Official policy corrigendum (`CW-026`)
  - Strict schema rejections (extra keys, empty documents, invented IDs, >5 IDs, extra response keys)
  - Strictly greater-than CGPA boundary test (`CGPA > 7.0` with `7.0` -> `ineligible`)
