import './style.css'
import { created, paid, cancelled, fixture, parseFixture, presets, readEvents, type Delivery } from './engine'

const app = document.querySelector('main')!
let events: Delivery[] = [created, paid]
let handler: 'naive' | 'fixed' = 'naive'
let dragIndex = -1
let importError = ''
const safe = (value: string) => value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!)

function render() {
  const results = fixture(events)
  const { ledger, cancelled: stopped } = results[handler]
  const open = app.querySelector('details')?.open
  const duplicate = ledger.length > 1
  app.innerHTML = `
    <header><div><svg width="32" height="32" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true">
      <path d="M16 2 30 10 16 18 2 10Z M2 16l14 8 14-8 M2 22l14 8 14-8"/></svg>
      RetryBench</div><small>● &nbsp; Synthetic sandbox</small></header>
    <section class="hero">
      <div><small>WEBHOOK REPLAY</small>
      <h1>One order. How many shipments?</h1>
      <p>Retry the payment webhook, then switch handlers to compare the slips.</p></div>
      <button id="retry" class="primary"><span aria-hidden="true">↻</span> Retry delivery</button>
    </section>
    <section class="presets" aria-label="Quick scenarios">
      <button id="preset-duplicate">Duplicate payment delivery · naive 2, fixed 1</button>
      <button id="preset-cancel">Cancellation before shipment · 0 slips</button>
      <button id="preset-conflict">Conflicting event ID reuse</button>
    </section>
    <p id="import-error" role="alert"></p>
    <div class="grid">
      <section class="panel">
        <div class="row"><h2>Delivery queue</h2><button id="reset">Reset</button></div>
        <div class="order"><b>Order #RB-1042</b><strong>${stopped ? 'Cancelled' : 'Paid'}</strong>
        <p>1 × Studio headphones · ₹4,999</p></div>
        <ol>${events.map((event, i) => `
          <li draggable="true" data-index="${i}">
            <span class="grip" aria-hidden="true">⠿</span>
            <div><b>${safe(event.type)}</b><code>${safe(event.id)} · rev ${event.revision}</code></div>
            ${[-1, 1].map(step => `<button data-step="${step}" aria-label="Move delivery ${i + 1} ${step < 0 ? 'up' : 'down'}"
              ${events[i + step] ? '' : 'disabled'}>${step < 0 ? '↑' : '↓'}</button>`).join('')}
          </li>`).join('')}</ol>
        <div class="actions">
          <button id="new" title="Same payment, different event ID">+ New event ID</button>
          <button id="cancel" ${stopped ? 'disabled' : ''}>+ Cancellation</button>
          <button id="run">Rerun</button>
        </div>
        <p>Drag or use arrows to reorder. Changes replay immediately.</p>
      </section>
      <section class="panel">
        <div class="row"><h2>Shipment output</h2>
          <div class="switch">${(['naive','fixed'] as const).map(key =>
            `<button id="${key}" aria-pressed="${handler === key}">${key === 'naive' ? 'Naive' : 'Fixed'}</button>`).join('')}
          </div>
        </div>
        <div class="canvas">
          <div class="summary" role="status">
            <b class="${duplicate ? 'bad' : ''}">${ledger.length} shipment${ledger.length === 1 ? '' : 's'}</b>
            <span>Naive ${results.naive.ledger.length} &nbsp; / &nbsp; Fixed ${results.fixed.ledger.length}</span>
          </div>
          <div class="slips">${ledger.map((entry, i) => `
            <article>
              <div><small>SHIPMENT SLIP</small><b>#${String(i + 1).padStart(2, '0')}</b></div>
              <h3>RB-1042</h3>Studio headphones × 1
              <div class="barcode"></div><code>${safe(entry.eventId)} · delivery ${entry.delivery}</code>
            </article>`).join('') || '<b>Cancelled before payment arrived.</b>'}</div>
          <p class="${duplicate ? 'bad' : ''}">${duplicate ? 'Duplicate shipment detected. Switch to Fixed.' :
            stopped ? 'Cancellation stops future shipments.' :
            handler === 'fixed' ? 'The ledger allows one shipment per order.' : 'Each payment delivery prints a new slip.'}</p>
        </div>
        <details ${open ? 'open' : ''}><summary>Side-effect ledger</summary>
          ${ledger.map((e, i) => `<code>Delivery ${e.delivery} · ${safe(e.eventId)} · Ship #${i + 1}</code>`).join('') || 'No shipments recorded.'}
        </details>
      </section>
    </div>
    <footer><span>Local replay · No real orders or payments</span>
      <div class="file-actions"><button id="import">Load regression fixture (.json)</button><input id="fixture-file" type="file" accept=".json,application/json" hidden>
      <button id="export">↓ &nbsp;Export regression fixture</button></div></footer>`
  const errorAlert = app.querySelector<HTMLElement>('#import-error')!
  errorAlert.textContent = importError
  if (importError) errorAlert.scrollIntoView({ block: 'nearest' })
}

function move(from: number, to: number) {
  if (!events[from] || !events[to]) return
  importError = ''
  events.splice(to, 0, events.splice(from, 1)[0])
  render()
  app.querySelector<HTMLButtonElement>(`[data-index="${to}"] button:enabled`)?.focus()
}

app.onclick = e => {
  const button = (e.target as Element).closest('button')
  if (!button) return
  const index = Number(button.closest('li')?.dataset.index)
  if (button.dataset.step) return move(index, index + Number(button.dataset.step))
  if (!['import', 'export', 'preset-conflict'].includes(button.id)) importError = ''
  switch (button.id) {
    case 'retry': events.push(paid); break
    case 'new': events.push({ ...paid, id: `evt_${200 + events.length}` }); break
    case 'cancel': events.push(cancelled); break
    case 'reset': events = [created, paid]; handler = 'naive'; importError = ''; break
    case 'fixed': case 'naive': handler = button.id; break
    case 'preset-duplicate': events = readEvents([...presets.duplicate]); handler = 'naive'; importError = ''; break
    case 'preset-cancel': events = readEvents([...presets.cancel]); handler = 'fixed'; importError = ''; break
    case 'preset-conflict':
      try { readEvents([...presets.conflict]) }
      catch (error) { importError = error instanceof Error ? error.message : 'Invalid fixture' }
      render()
      return
    case 'import': app.querySelector<HTMLInputElement>('#fixture-file')!.click(); return
    case 'export': {
      const link = document.createElement('a')
      link.href = URL.createObjectURL(new Blob([JSON.stringify(fixture(events), null, 2)], { type: 'application/json' }))
      link.download = 'retrybench.json'
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 1000)
      return
    }
  }
  render()
  document.getElementById(button.id)?.focus({ preventScroll: true })
}

app.onchange = async event => {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  input.value = ''
  try {
    if (file.size > 1_000_000) throw new Error('Fixture exceeds the 1 MB import limit')
    const imported = parseFixture(await file.text())
    events = imported.events
    importError = ''
    render()
    app.querySelector<HTMLElement>('.grid')!.scrollIntoView({ block: 'start' })
  } catch (error) {
    importError = error instanceof Error ? error.message : 'Invalid regression fixture'
    render()
  }
}

app.ondragstart = e => {
  dragIndex = Number((e.target as Element).closest('li')?.dataset.index)
  e.dataTransfer?.setData('text/plain', String(dragIndex))
}
app.ondragover = e => e.preventDefault()
app.ondrop = e => {
  e.preventDefault()
  move(dragIndex, Number((e.target as Element).closest('li')?.dataset.index))
  dragIndex = -1
}
app.ondragend = () => { dragIndex = -1 }
render()
