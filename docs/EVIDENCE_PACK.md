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

`7181f62` — [GitHub Actions verification and deployment](https://github.com/Konseptt/RetryBench/actions/runs/51823265660):
`verify` success, `deploy` success. Local Node v24.21.0, npm 11.19.0:

| Command | Observed result |
| --- | --- |
| `npm test` | 1 file passed; 7 tests passed (7) |
| `npm run smoke` (NO_COLOR unset) | 1 passed (8.6s); no browser errors or warnings |
| `npm run build` | TypeScript passed; Vite transformed 6 modules; JS 5.80 kB, CSS 3.50 kB |
| `npm audit` | found 0 vulnerabilities |
| `git push` | `6c681c7..7181f62 main -> main` |

Live Chromium check on [Pages](https://konseptt.github.io/RetryBench/):
HTTP 200. Initial 1 slip, retry 2, fixed 1, drag cancellation to first 0.
No horizontal overflow at 375 × 800. All counts refer to simulated effects.

For the contest, retain original Codex session records for any follow-up work,
including actual model, effort selection, rationale, prompt and test result.
This log cannot establish those settings retroactively.

## Authentic Codex CLI Session

**2026-12-25** · Codex CLI 0.180.0 · `gpt-6-luna` · reasoning effort `low`
· provider `headroom` · read-only review. Low effort suited three localized
failures with explicit assertions. This session covers the follow-up review only.

**Prompt summary:** Inspect AGENTS.md, the engine and three uncommitted regressions.
Diagnose failures and suggest a minimal patch preserving duplicate retries.

Codex identified array aliasing, whitespace IDs and conflicting event types.
OpenCode (GPT-6.3 Astra, effort unavailable) wrote the tests, ran the commands
and applied the fix. Codex suggested `[...events]`; that would retain shared
objects. The regression edits an event too, so the fix copies each flat event.
Repeated cancellations with the same ID and type remain valid.

**Before fix** (`c4ab7bc` plus new tests), `npm test`, exit 1. Output excerpts:

```text
❯ tests/engine.test.ts (10 tests | 3 failed) 21ms
  × a fixture stays replayable after its source queue changes 8ms
  × reject a blank imported event ID 3ms
  × one event ID cannot represent both payment and cancellation 1ms

AssertionError: expected [ { id: 'edited', …(2) }, …(1) ] to deeply equal [ { id: 'original', …(2) } ]
AssertionError: expected [Function] to throw an error
AssertionError: expected [Function] to throw an error

Test Files  1 failed (1)
     Tests  3 failed | 7 passed (10)
```

**After fix** `f58b84bde518fb30825724bf07793567382a6591` (tests and engine).
Local output excerpts, all exit 0:

```text
npm test
Test Files  1 passed (1)
     Tests  10 passed (10)

npm run build
> tsc && vite build
✓ 6 modules transformed.
✓ built in 824ms

npm run smoke
1 passed (27.2s)
```

## Codex CLI Implementation Session

**2026-12-25** · Codex CLI 0.180.0 · `gpt-6-luna` · `medium` effort
· provider `headroom` · commit `15995caa6d1fe71908c292bbac577cf8568dcf0a`.

Codex implemented three presets and local JSON replay in `src/engine/index.ts`,
`src/main.ts`, `src/style.css`, `tests/engine.test.ts` and `tests/retry.spec.ts`.
Medium effort covered validation across the engine and browser. Review caught
repeated IDs in the duplicate preset. Codex switched to distinct IDs, added
an assertion and moved inline errors beside the presets.

Final independent checks in OpenCode: `npm test` 17/17 passed;
`npm run build` passed (291 ms); `npm run smoke` 1/1 passed (10.2 s),
including download, reset, reload and malformed JSON recovery.
