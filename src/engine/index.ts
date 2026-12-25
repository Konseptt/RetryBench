export const created = { id: 'evt_101', type: 'order.created', revision: 1 } as const
export const paid = { id: 'evt_102', type: 'payment.succeeded', revision: 2 } as const
export const cancelled = { id: 'evt_103', type: 'order.cancelled', revision: 3 } as const

export const presets = {
  duplicate: [created, paid, { ...paid, id: 'evt_202' }],
  cancel: [created, cancelled, paid],
  conflict: [created, paid, { ...cancelled, id: paid.id }],
}

export type Delivery = {
  id: string
  type: typeof created.type | typeof paid.type | typeof cancelled.type
  revision: number
}

type State = {
  revision: number
  cancelled: boolean
  ledger: readonly { delivery: number; eventId: string }[]
}

export function naiveHandler(state: State, event: Delivery, index: number): State {
  const ship = event.type === 'payment.succeeded' && !state.cancelled
  return {
    revision: Math.max(state.revision, event.revision),
    cancelled: state.cancelled || event.type === 'order.cancelled',
    ledger: ship
      ? [...state.ledger, { delivery: index + 1, eventId: event.id }]
      : state.ledger,
  }
}

export function fixedHandler(state: State, event: Delivery, index: number): State {
  if (event.revision <= state.revision || state.cancelled) return state
  // The order's shipment is the effect to deduplicate, even across new event IDs.
  if (event.type === 'payment.succeeded' && state.ledger.length) {
    return { ...state, revision: event.revision }
  }
  return naiveHandler(state, event, index)
}

export function replay(events: readonly Delivery[], handler: typeof fixedHandler) {
  return events.reduce<State>(handler, { revision: 0, cancelled: false, ledger: [] })
}

export function fixture(queue: readonly Delivery[]) {
  const events = queue.map(event => ({ ...event }))
  return {
    events,
    naive: replay(events, naiveHandler),
    fixed: replay(events, fixedHandler),
  }
}

// JSON imports widen string literals. Validate them before calling either reducer.
export function readEvents(events: unknown): Delivery[] {
  if (!Array.isArray(events)) throw new Error('Invalid RetryBench events')
  const types = new Map<string, Delivery['type']>()
  for (const e of events) {
    if (!e || typeof e !== 'object' || typeof e.id !== 'string' || !e.id.trim()) throw new Error('Event ID must be a non-blank string')
    if (types.has(e.id) && types.get(e.id) !== e.type) throw new Error(`Event ID “${e.id}” is reused for conflicting event types`)
    if (![created.type, paid.type, cancelled.type].includes(e.type) || !Number.isSafeInteger(e.revision) || e.revision <= 0) throw new Error('Invalid RetryBench event fields')
    types.set(e.id, e.type)
  }
  return events as Delivery[]
}

export function readFixture(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Fixture must be a JSON object')
  const candidate = value as Record<string, unknown>
  const events = readEvents(candidate.events)
  const result = fixture(events)
  for (const key of ['naive', 'fixed'] as const) {
    const state = candidate[key]
    if (!state || typeof state !== 'object' || Array.isArray(state)) throw new Error(`Fixture is missing valid ${key} results`)
    const actual = state as Record<string, unknown>
    const expected = result[key]
    if (actual.revision !== expected.revision || actual.cancelled !== expected.cancelled || !Array.isArray(actual.ledger) || actual.ledger.length !== expected.ledger.length ||
        actual.ledger.some((entry, i) => entry?.delivery !== expected.ledger[i]?.delivery || entry?.eventId !== expected.ledger[i]?.eventId)) {
      throw new Error(`Fixture ${key} results do not match its events`)
    }
  }
  return result
}

export function parseFixture(text: string) {
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch (error) {
    if (error instanceof SyntaxError) throw new Error('Malformed JSON')
    throw error
  }
  return readFixture(value)
}
