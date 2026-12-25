# RetryBench engineering log

Source: one user brief, split into stage summaries below. All stages in this run:
OpenCode, OpenAI GPT-6.3 Astra (`openai/gpt-6.3-astra`); reasoning effort
not exposed. No Codex client session or effort selection verified. This is a
development log, not a Codex transcript. Commit references follow each stage.

## 1. Understand and plan

Goal: demonstrate a duplicate shipment without contacting a payment provider.
Prompt: scaffold static TypeScript, isolated tests, repository rules and evidence.
`1dbf8db` — `npm run build`: type check passed, 4 modules transformed.

## 2. Build

Goal: expose duplicate shipments and prevent them on the same schedule.
Prompt: implement naive and guarded reducers, replay and JSON fixtures.
Payment success triggers shipment. Order revisions are synthetic and monotonic
at the source. The ledger records delivery position as well as event ID.
`db0e4fc` — `npx tsc`: exit 0. Node probe of `fixture([paid,paid])`:
ledger lengths `2 1`.

## 3. Test

Goal: make the failure reproducible. Prompt: test ID changes, stale revisions,
cancellation order, deterministic JSON and the browser retry flow.
The naive tests assert the observed violation so the suite can stay green.
`5fbe772` — `npm test`: 7 passed (7); `npx tsc`: exit 0.
Browser acceptance runs with the UI in stage 4.

## 4. Build the interaction

Goal: compare both counts and inspect the selected slips. Prompt: add retry,
handler switch, ledger, reorder, rerun and export to the seeded order.
`6c681c7` — `npm run smoke`: 1 passed (initial, retry, switch and ledger).
`npm run build`: 6 modules transformed. Playwright inherited conflicting
terminal color variables; the browser logged no warnings or errors.

## 5. Review, document, ship and automate

Goal: guard the exported fixture and deploy only verified builds.
Prompt: audit runtime, add CI, Pages and a runnable regression example.
Review: distinguish a new event ID from a new payment. Extend the smoke test
through cancellation, reorder, rerun and download; replay the actual JSON.
