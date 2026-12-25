import { expect, test } from 'vitest'
import { cancelled, created, fixture, paid, readEvents } from '../src/engine'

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
  expect(() => readEvents([{ ...paid, id: ' \t' }])).toThrow('Invalid')
})

test('one event ID cannot represent both payment and cancellation', () => {
  expect(() => readEvents([paid, { ...cancelled, id: paid.id }])).toThrow('Invalid')
  expect(readEvents([cancelled, cancelled])).toEqual([cancelled, cancelled])
})
