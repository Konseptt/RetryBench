# RetryBench

Vite serves a static TypeScript app. Keep DOM and download logic in `src/main.ts`.
`src/engine/` owns the replay, reducers and fixture format. Use only synthetic data.

- One order, one payment. Preserve delivery order, including repeated event IDs.
- Every replay starts empty. No clocks, randomness, network calls or real shipments.
- Fixed handler: ignore stale revisions, never ship before payment or after cancellation,
  and record at most one shipment per order. Cancellation cannot undo a shipment.
- Keep the naive bug reproducible. Compare both handlers on identical input.
- Preserve exported JSON compatibility. Test changed invariants in `tests/`.

Use Node 24. `npm ci`, `npx playwright install chromium`, `npm test` (Vitest),
`npm run smoke` (Playwright starts Vite), `npm run build` (type check and bundle).
Record actual tools, results and commits in `docs/EVIDENCE_PACK.md`.
