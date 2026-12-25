# RetryBench

Replay one paid order, watch a duplicate webhook ship it twice, then verify the fix on the same deliveries.

[Live demo](https://konseptt.github.io/RetryBench/) · [Engineering evidence](docs/EVIDENCE_PACK.md) · [CI](https://github.com/Konseptt/RetryBench/actions)

Click **Retry delivery**, switch to **Fixed**, then open **Side-effect ledger**.
Try **New event ID** for the same payment. Add a cancellation and move it
before payment. Both handlers should now print zero slips.

## Run locally

Node 24. No account, keys or backend. All events and shipments are synthetic.

```sh
npm ci
npx playwright install chromium --only-shell
npm test
npm run smoke
npm run build
npm run dev
```

## Replay an exported regression

Choose **Export regression fixture**. Review the expected ledger, save the file
as `tests/retrybench.json`, then create `tests/export.test.ts`:

```ts
import { expect, test } from 'vitest'
import { fixture, readEvents } from '../src/engine'
import snapshot from './retrybench.json'

test('exported delivery order', () => {
  const result = fixture(readEvents(snapshot.events))
  expect(result).toEqual(snapshot)
  expect(result.fixed.ledger.length).toBeLessThanOrEqual(1)
})
```

Run `npm test`. The snapshot pins delivery positions, event IDs and final states.
Review expected behavior before accepting a new snapshot.

## Architecture

`src/main.ts` passes the ordered queue to two pure reducers in `src/engine/`.
Each replay starts empty. Payment success triggers fulfillment. The naive
handler ships on every success until cancellation. The fixed handler rejects
stale revisions and checks the order's shipment ledger before emitting another
slip. Each slip records the triggering delivery number and event ID.

This simulation assumes a single order, one payment, monotonic source revisions
and terminal cancellation. A real fulfillment service also needs durable,
atomic writes and an idempotent downstream shipper.
