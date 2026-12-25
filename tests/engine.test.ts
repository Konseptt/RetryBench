import { expect, test } from 'vitest'
import { cancelled, created, fixture, paid, parseFixture, presets, readEvents, readFixture } from '../src/engine'

test.each([
  ['duplicate delivery', paid],
  ['new event ID', { ...paid, id: 'evt_202' }],
  ['new ID and revision', { ...paid, id: 'evt_203', revision: 3 }],
] as const)('%s: naive violates the one-shipment rule', (_, retry) => {
  const { naive, fixed } = fixture([created, paid, retry])
  expect(naive.ledger).toEqual([
    { delivery: 2, eventId: paid.id },
    { delivery: 3, eventId: retry.id },
  ])
  expect(fixed.ledger).toEqual([{ delivery: 2, eventId: paid.id }])
})

test('a stale payment cannot trigger a shipment', () => {
  const { fixed } = fixture([{ ...created, revision: 4 }, paid])
  expect(fixed.revision).toBe(4)
  expect(fixed.ledger).toHaveLength(0)
})

test('only cancellation before fulfillment prevents the shipment', () => {
  expect(fixture([cancelled, created, paid]).fixed.ledger).toHaveLength(0)
  expect(fixture([paid, cancelled, paid]).fixed.ledger).toHaveLength(1)
})

test('replay is deterministic across JSON round trips', () => {
  const events = Object.freeze([paid, created, paid])
  const snapshot = JSON.parse(JSON.stringify(fixture(events)))
  expect(fixture(readEvents(snapshot.events))).toEqual(snapshot)
  expect(fixture(events)).toEqual(snapshot)
})

test('reject malformed imported events', () => {
  expect(() => readEvents([{ ...paid, revision: '2' }])).toThrow('Invalid')
})

test('a fixture stays replayable after its source queue changes', () => {
  const queue = [{ ...paid, id: 'original' }]
  const snapshot = fixture(queue)
  queue[0].id = 'edited'
  queue.push({ ...paid })
  expect(snapshot.events).toEqual([{ ...paid, id: 'original' }])
  expect(fixture(snapshot.events)).toEqual(snapshot)
})

test('reject a blank imported event ID', () => {
  expect(() => readEvents([{ ...paid, id: ' \t' }])).toThrow('non-blank')
})

test('one event ID cannot represent both payment and cancellation', () => {
  expect(() => readEvents([paid, { ...cancelled, id: paid.id }])).toThrow('conflicting event types')
  expect(readEvents([cancelled, cancelled])).toEqual([cancelled, cancelled])
})

test('quick scenario queues produce their advertised shipment counts', () => {
  const duplicateEvents = readEvents([...presets.duplicate])
  expect(new Set(duplicateEvents.map(event => event.id)).size).toBe(duplicateEvents.length)
  const duplicate = fixture(duplicateEvents)
  expect([duplicate.naive.ledger.length, duplicate.fixed.ledger.length]).toEqual([2, 1])
  expect(fixture(readEvents([...presets.cancel])).fixed.ledger).toHaveLength(0)
  expect(() => readEvents([...presets.conflict])).toThrow(/conflicting event types/)
})

test('accepts and recomputes a full export while preserving repeated deliveries', () => {
  const exported = fixture(readEvents([...presets.duplicate]))
  expect(readFixture(JSON.parse(JSON.stringify(exported)))).toEqual(exported)
  expect(readFixture({ ...exported, naive: { ...exported.naive, ledger: [...exported.naive.ledger] } }).events).toHaveLength(3)
})

test.each([
  ['missing fixed state', ({ events, naive }: ReturnType<typeof fixture>) => ({ events, naive })],
  ['missing nested ledger field', (value: ReturnType<typeof fixture>) => ({ ...value, fixed: { ...value.fixed, ledger: [{ delivery: 2 }] } })],
  ['mismatched recomputed result', (value: ReturnType<typeof fixture>) => ({ ...value, naive: { ...value.naive, cancelled: true } })],
] as const)('rejects invalid full fixture: %s', (_, mutate) => {
  expect(() => readFixture(mutate(fixture([created, paid])))).toThrow()
})

test('import rejects blank IDs and conflicting reuse with specific errors', () => {
  expect(() => readFixture(fixture([{ ...paid, id: '  ' }]))).toThrow(/non-blank/)
  expect(() => readFixture(fixture([paid, { ...cancelled, id: paid.id }]))).toThrow(/conflicting event types/)
})

test('reports malformed JSON clearly', () => {
  expect(() => parseFixture('{')).toThrow('Malformed JSON')
})
