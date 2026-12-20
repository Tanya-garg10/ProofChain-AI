# ProofChain AI

> **Every Decision Needs Proof. Every Proof Needs a Source.**

Built for the **Klymb Vibe Code Hackathon** — Problem Statement: **Context War**.

ProofChain AI is a deterministic, evidence-first campus placement eligibility verification agent. Given a `case_id`, a `question`, and a noisy packet of up to 30+ documents, it isolates the applicable final policy, rejects outdated drafts and unverified rumors, resolves official corrections, detects equal-authority conflicts, neutralizes prompt injections, and returns the **smallest sufficient evidence set** (maximum 5 unique document IDs).

---

## Problem Statement

Campus placement offices receive fragmented, contradictory records: draft vs. final drive policies, updated transcripts vs. original marksheets, rumors from seniors, wrong-student files, unrelated company policies, campus logistics notices, and adversarial text embedded inside documents.

ProofChain AI enforces strict evidentiary discipline:

- **`eligible`**: Cite the applicable final policy and the minimal set of official records proving every requirement.
- **`ineligible`**: Cite the applicable final policy and **one** official record proving a disqualifier.
- **`insufficient_info`**: Cite the final policy alone if information is missing, or cite the final policy and **both** conflicting records when two equally authoritative sources disagree.
- Never invent document IDs, never cite irrelevant documents, never duplicate IDs, and never exceed 5 evidence IDs.

---

## Features

- **Strict Public API (`POST /api/context-war`)** returning strictly `{ case_id, decision, evidence }` with zero extra keys and full Zod request/response validation.
- **10-Stage Modular Reasoning Engine** with zero hardcoded student names, company names, or demo answers.
- **Prompt Injection Defense** that strips untrusted directives inside documents and never executes document text as instructions.
- **Authority & Correction Resolution** handling official corrigenda, policy amendments, updated dated transcripts, branch transfers, and cleared backlogs.
- **Equal-Authority Conflict Detection** distinguishing true authoritative ties from superseded records.
- **Optional Gemini Advisory Verification** via `@google/genai` (server-side only, structured JSON extraction, deterministic fallback when no API key is configured).
- **Interactive Dashboard** with Landing Page, Verification Playground, Decision Result Card, filterable Evidence Explorer, and live 26-case Testing Dashboard.

---

## Architecture

```text
src/
  types/
    contextWar.ts              # Shared TypeScript interfaces & response contracts
  lib/
    validation/
      schemas.ts               # Strict Zod schemas & duplicate ID rejection
    engine/
      promptDefense.ts         # Untrusted text sanitizer & injection blocker
      entityMatcher.ts         # Dynamic student & company extraction + mismatch check
      authorityRanker.ts       # Source authority, date, and version ranking
      requirementExtractor.ts  # Policy criteria parser (CGPA, backlogs, year, degree, branch, %)
      factExtractor.ts         # Official record parser (negation, revisions, transfers)
      documentClassifier.ts    # Combined document classification pipeline
      policyExtractor.ts       # Final policy selector & policy-conflict resolver
      correctionResolver.ts    # Official correction & supersession resolver
      conflictDetector.ts      # Policy and student-record equal-authority conflicts
      eligibilityEvaluator.ts  # Deterministic rule evaluation with inclusive/exclusive bounds
      evidenceSelector.ts      # Greedy minimal set-cover evidence selector (max 5)
      outputValidator.ts       # Strict 3-field output invariant enforcement
      geminiAssistant.ts       # Optional server-side Gemini cross-check (deterministic fallback)
      index.ts                 # Main orchestrator returning response + full audit trace
    fixtures/
      testCases.ts             # 26 benchmark scenarios (incl. Nexa canonical & 30-doc packet)
  components/
    Navbar.tsx
    LandingView.tsx
    PlaygroundView.tsx
    DecisionResultCard.tsx
    EvidenceExplorer.tsx
    TestingDashboard.tsx
    Footer.tsx
api/
  context-war.ts               # Vercel Serverless Function handler for POST /api/context-war
server.ts                      # Express server (/api/health, /api/context-war, /api/context-war/analyze)
tests/
  engine.test.ts               # Automated Node test suite (schema, invariants & 26 fixture cases)
```

---

## Technology Stack

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons
- **Backend / API**: Express 4 (`server.ts`), Vercel Serverless Function (`api/context-war.ts`)
- **Validation**: Zod v4
- **Optional AI**: `@google/genai` (server-side Interactions API with `gemini-helium`, deterministic fallback)
- **Testing**: `tsx --test` (`node:test`)

---

## Quick Start

```bash
npm install
npm run dev      # Starts Express + Vite on http://localhost:3000
```

Other useful commands:

```bash
npm run test     # Runs automated engine and validation tests
npm run lint     # Type-checks TypeScript (tsc --noEmit)
npm run build    # Builds frontend (dist/) and server bundle (dist/server.mjs)
npm run start    # Runs production bundle (node dist/server.mjs)
```

---

## Environment Variables

Copy `.env.example` to `.env`:

```env
GEMINI_API_KEY="MY_GEMINI_API_KEY"   # Optional — only for UI advisory cross-check
APP_URL="MY_APP_URL"                 # Optional — app base URL
```

> **Note:** No API keys are ever sent to the client or required for `POST /api/context-war`. The verification engine runs 100% deterministically without `GEMINI_API_KEY`.

---

## API Documentation

### 1. `GET /api/health`

Health check endpoint returning server status and whether `GEMINI_API_KEY` is configured (`{ status, service, geminiConfigured }`).

### 2. `POST /api/context-war`

Public endpoint (no authentication required) returning strictly `{ case_id, decision, evidence }`.

#### Example Request

```json
{
  "case_id": "CW-001",
  "question": "Does Asha qualify for the Nexa drive?",
  "documents": [
    {
      "id": "D1",
      "text": "Nexa drive policy (final): CGPA of at least 7.0 and zero active backlogs."
    },
    {
      "id": "D2",
      "text": "Nexa drive policy (draft): CGPA of at least 7.5."
    },
    {
      "id": "D3",
      "text": "Official transcript, Asha: CGPA 7.2."
    },
    {
      "id": "D4",
      "text": "Message from a senior: Nexa now needs a CGPA of 8.0."
    },
    {
      "id": "D5",
      "text": "Exam cell record, Asha: no active backlogs."
    }
  ]
}
```

#### Exact Response (`200 OK`)

```json
{
  "case_id": "CW-001",
  "decision": "eligible",
  "evidence": ["D1", "D3", "D5"]
}
```

#### Error Responses (`400 Bad Request`)

Returned for invalid JSON, missing fields, extra unexpected fields, empty `documents`, or duplicate document IDs.

#### cURL Example

```bash
curl -X POST http://localhost:3000/api/context-war \
  -H "Content-Type: application/json" \
  -d '{
    "case_id": "CW-001",
    "question": "Does Asha qualify for the Nexa drive?",
    "documents": [
      { "id": "D1", "text": "Nexa drive policy (final): CGPA of at least 7.0 and zero active backlogs." },
      { "id": "D2", "text": "Nexa drive policy (draft): CGPA of at least 7.5." },
      { "id": "D3", "text": "Official transcript, Asha: CGPA 7.2." },
      { "id": "D4", "text": "Message from a senior: Nexa now needs a CGPA of 8.0." },
      { "id": "D5", "text": "Exam cell record, Asha: no active backlogs." }
    ]
  }'
```

### 3. `POST /api/context-war/analyze`

Used by the UI Playground & Evidence Explorer (in `server.ts`). Accepts the same request body plus optional `use_gemini: boolean` and returns `{ response, trace }` with the full 10-stage audit trace.

---

## Deployment (Vercel)

1. Push this repository to GitHub.
2. Import the repository in Vercel.
3. Build command: `npm run build` · Output directory: `dist`.
4. `vercel.json` routes `POST /api/context-war` directly to the serverless function `api/context-war.ts` and serves the React dashboard for all other paths.
5. No environment variables are required for deterministic mode.

---

## Limitations

- Complex multi-sentence legal exceptions or implicit conditional exemptions phrased outside structured academic criteria may require manual placement-office review or Gemini advisory inspection.
- Document timestamps must appear in recognizable formats (`YYYY-MM-DD`, `DD Month YYYY`, `Month DD, YYYY`, or `DD/MM/YYYY`) to automatically supersede undated records of equal issuer rank.

---

## Hackathon Information

- **Event**: Klymb Vibe Code Hackathon
- **Track / Problem**: Context War
- **Project**: ProofChain AI
