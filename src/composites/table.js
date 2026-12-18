import '../primitives/badge.js'
import '../primitives/button.js'
import '../primitives/inputText.js'
import '../primitives/inputNumber.js'
import '../primitives/inputDate.js'
import '../primitives/select.js'

const template = document.createElement('template')
template.innerHTML = `
  <style>
    :host {
      display: block;
      box-sizing: border-box;

      /* Exposed vars */
      --table-font:               var(--font-body, "Fira Code", monospace);
      --table-font-size:          var(--text-sm);
      --table-color:              var(--color-fg-primary);
      --table-bg:                 var(--color-bg-primary);
      --table-border-color:       var(--color-divider);
      --table-radius:             var(--radius);
      --table-cell-padding:       var(--space-2) var(--space-3);
      --table-header-bg:          var(--color-bg-secondary);
      --table-header-color:       var(--color-fg-secondary);
      --table-filter-bg:          var(--color-bg-primary);
      --table-row-hover-bg:       var(--color-bg-hover);
      --table-row-selected-bg:    var(--color-bg-active);
      --table-group-bg:           var(--color-bg-secondary);
      --table-muted-color:        var(--color-fg-muted);
      --table-toolbar-gap:        var(--space-3);
      --table-focus-ring:         var(--focus-ring);
      --table-transition:         var(--transition-fast);
    }

    .toolbar {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      gap: var(--table-toolbar-gap);
      margin-bottom: var(--space-3);
    }
    .toolbar [hidden] { display: none; }
    .toolbar .search { flex: 1 1 200px; }
    .toolbar .group  { flex: 0 1 200px; }
    .count {
      margin-left: auto;
      font-family: var(--table-font);
      font-size: var(--table-font-size);
      color: var(--table-muted-color);
    }

    .date-range { display: flex; flex-direction: column; gap: var(--space-1); min-width: 0; }
    /* Size containment drops the date input's intrinsic width so the column width wins */
    .date-range r-input-date { contain: inline-size; }
    .date-range .date-clear { align-self: flex-start; }
    .date-range .date-clear[hidden] { display: none; }

    .scroll {
      overflow-x: auto;
      border: 1px solid var(--table-border-color);
      border-radius: var(--table-radius);
      background: var(--table-bg);
    }

    table {
      width: 100%;
      border-collapse: collapse;
      font-family: var(--table-font);
      font-size: var(--table-font-size);
      color: var(--table-color);
    }

    th, td {
      padding: var(--table-cell-padding);
      text-align: left;
      border-bottom: 1px solid var(--table-border-color);
      vertical-align: middle;
    }
    tbody tr:last-child td { border-bottom: none; }

    thead th { position: relative; }
    thead th {
      background: var(--table-header-bg);
      color: var(--table-header-color);
      font-weight: var(--font-weight-medium);
      white-space: nowrap;
    }
    thead tr.filters th {
      background: var(--table-filter-bg);
      font-weight: var(--font-weight-normal);
    }

    .sort-btn {
      all: unset;
      display: inline-flex;
      align-items: center;
      gap: var(--space-1);
      cursor: pointer;
      font: inherit;
      color: inherit;
      border-radius: var(--table-radius);
    }
    .sort-btn:focus-visible { box-shadow: var(--table-focus-ring); }
    .sort-ind { color: var(--table-muted-color); min-width: 1ch; }
    th[aria-sort="ascending"]  .sort-ind,
    th[aria-sort="descending"] .sort-ind { color: var(--color-focus); }

    .resizer {
      position: absolute;
      top: 0;
      right: 0;
      bottom: 0;
      width: 8px;
      cursor: col-resize;
      touch-action: none;
      user-select: none;
    }
    .resizer::after {
      content: '';
      position: absolute;
      top: 25%;
      bottom: 25%;
      right: 3px;
      width: 2px;
      border-radius: 1px;
      background: var(--table-border-color);
    }
    .resizer:hover::after,
    .resizer:focus-visible::after,
    .resizer.active::after { background: var(--color-focus); }
    .resizer:focus-visible { outline: none; }
    :host(.resizing) { user-select: none; cursor: col-resize; }

    tr.row { transition: background-color var(--table-transition); }
    :host([selectable]) tr.row { cursor: pointer; }
    :host([selectable]) tr.row:hover { background: var(--table-row-hover-bg); }
    tr.row:focus-visible { outline: none; box-shadow: inset var(--table-focus-ring); }
    tr.row[aria-selected="true"],
    :host([selectable]) tr.row[aria-selected="true"]:hover {
      background: var(--table-row-selected-bg);
    }

    tr.group-row td {
      background: var(--table-group-bg);
      font-weight: var(--font-weight-medium);
      cursor: pointer;
      user-select: none;
    }
    tr.group-row:focus-visible { outline: none; box-shadow: inset var(--table-focus-ring); }
    .group-label { display: inline-flex; align-items: center; gap: var(--space-2); }
    .chevron { display: inline-block; width: 1ch; color: var(--table-muted-color); }

    td.empty {
      text-align: center;
      color: var(--table-muted-color);
      padding: var(--space-6) var(--space-3);
    }
  </style>

  <div class="toolbar">
    <r-input-text class="search" placeholder="Search all columns…" hidden></r-input-text>
    <r-select class="group" label="Group by" hidden></r-select>
    <r-button class="clear" ghost hidden>Clear filters</r-button>
    <span class="count"></span>
  </div>
  <div class="scroll">
    <table>
      <thead></thead>
      <tbody></tbody>
    </table>
  </div>
`

const EMPTY = v => v === null || v === undefined || v === ''

class RTable extends HTMLElement {
  #columns = []
  #data = []
  #sort = null
  #search = ''
  #colFilters = {}
  #selectEls = new Map()
  #groupBy = ''
  #collapsed = new Set()
  #selectedId
  #hasSelection = false

  constructor() {
    super()
    this.attachShadow({ mode: 'open' })
    this.shadowRoot.append(template.content.cloneNode(true))
    this._table  = this.shadowRoot.querySelector('table')
    this._thead  = this.shadowRoot.querySelector('thead')
    this._tbody  = this.shadowRoot.querySelector('tbody')
    this._search = this.shadowRoot.querySelector('.search')
    this._group  = this.shadowRoot.querySelector('.group')
    this._clear  = this.shadowRoot.querySelector('.clear')
    this._count  = this.shadowRoot.querySelector('.count')

    this._search.addEventListener('input', () => {
      this.#search = this._search.value
      this.#emitFilter()
      this.#renderBody()
    })
    this._group.addEventListener('change', e => {
      e.stopPropagation()
      this.groupBy = this._group.value
    })
    this._clear.addEventListener('click', () => this.clearFilters())
    this._tbody.addEventListener('click', e => this.#onBodyClick(e))
    this._tbody.addEventListener('keydown', e => {
      if (e.key !== 'Enter' && e.key !== ' ') return
      if (!e.target.closest('tr')) return
      e.preventDefault()
      this.#onBodyClick(e)
    })
  }

  static get observedAttributes() {
    return ['searchable', 'selectable', 'row-key', 'group-by']
  }

  attributeChangedCallback(name, oldValue, newValue) {
    if (oldValue === newValue) return
    if (name === 'group-by') {
      this.#groupBy = newValue ?? ''
      this.#syncToolbar()
    }
    if (name === 'searchable') this.#syncToolbar()
    if (this.isConnected) this.#renderBody()
  }

  connectedCallback() {
    this.#buildHead()
    this.#syncToolbar()
    this.#renderBody()
  }

  get columns() { return this.#columns }
  set columns(cols) {
    this.#columns = Array.isArray(cols) ? cols : []
    this.#sort = null
    this.#search = ''
    this.#colFilters = {}
    this._search.value = ''
    this.#resetWidths()
    if (this.#groupBy && !this.#columns.some(c => c.key === this.#groupBy)) this.#groupBy = ''
    if (this.isConnected) {
      this.#buildHead()
      this.#syncToolbar()
      this.#renderBody()
    }
  }

  get data() { return this.#data }
  set data(rows) {
    this.#data = Array.isArray(rows) ? rows : []
    if (this.#hasSelection && !this.#findSelected()) {
      this.#hasSelection = false
      this.#selectedId = undefined
    }
    if (this.isConnected) {
      this.#refreshSelectFilters()
      this.#syncToolbar()
      this.#renderBody()
    }
  }

  get sort() { return this.#sort && { ...this.#sort } }
  set sort(s) {
    this.#sort = s && s.key ? { key: s.key, dir: s.dir === 'desc' ? 'desc' : 'asc' } : null
    this.#updateSortIndicators()
    this.dispatchEvent(new CustomEvent('sort-change', {
      detail: { sort: this.sort }, bubbles: true, composed: true
    }))
    this.#renderBody()
  }

  get groupBy() { return this.#groupBy }
  set groupBy(key) {
    const next = key || ''
    if (next === this.#groupBy) return
    this.#groupBy = next
    this.#collapsed.clear()
    this.#syncToolbar()
    this.dispatchEvent(new CustomEvent('group-change', {
      detail: { groupBy: next || null }, bubbles: true, composed: true
    }))
    this.#renderBody()
  }

  get filters() {
    return { search: this.#search, columns: { ...this.#colFilters } }
  }

  /* The selected row as a plain object ({ columnKey: value, ... }), or null */
  get selected() {
    const row = this.#hasSelection ? this.#findSelected() : null
    return row ? { ...row } : null
  }
  set selected(row) {
    if (!row) { this.clearSelection(); return }
    const id = this.#rowId(row)
    const match = this.#data.find(r => this.#rowId(r) === id)
    if (match) this.#select(match)
  }

  clearSelection() {
    if (!this.#hasSelection) return
    this.#hasSelection = false
    this.#selectedId = undefined
    this.#emitSelection()
    this.#renderBody()
  }

  clearFilters() {
    this.#search = ''
    this.#colFilters = {}
    this._search.value = ''
    this.#buildHead()
    this.#emitFilter()
    this.#renderBody()
  }

  /* ── helpers ─────────────────────────────────── */

  #rowId(row) {
    const key = this.getAttribute('row-key')
    return key ? row[key] : row
  }

  #findSelected() {
    return this.#data.find(r => this.#rowId(r) === this.#selectedId) ?? null
  }

  #select(row) {
    this.#hasSelection = true
    this.#selectedId = this.#rowId(row)
    this.#emitSelection()
    this.#renderBody()
  }

  #emitSelection() {
    this.dispatchEvent(new CustomEvent('selection-change', {
      detail: { selected: this.selected }, bubbles: true, composed: true
    }))
  }

  #emitFilter() {
    this.dispatchEvent(new CustomEvent('filter-change', {
      detail: this.filters, bubbles: true, composed: true
    }))
  }

  #setColFilter(key, value) {
    if (EMPTY(value) || (typeof value === 'number' && isNaN(value))) delete this.#colFilters[key]
    else this.#colFilters[key] = value
    this.#emitFilter()
    this.#renderBody()
  }

  #dateStr(v) {
    if (EMPTY(v)) return ''
    if (v instanceof Date) {
      return `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, '0')}-${String(v.getDate()).padStart(2, '0')}`
    }
    return String(v).slice(0, 10)
  }

  #cellText(col, v) {
    if (EMPTY(v)) return ''
    if (col.type === 'date') return this.#dateStr(v)
    return String(v)
  }

  /* ── head / toolbar ──────────────────────────── */

  #buildHead() {
    this._thead.innerHTML = ''
    this.#selectEls.clear()
    const headRow = document.createElement('tr')
    this.#columns.forEach(col => {
      const th = document.createElement('th')
      th.scope = 'col'
      this.#applyWidth(th, col)
      if (col.sortable) {
        const btn = document.createElement('button')
        btn.type = 'button'
        btn.className = 'sort-btn'
        btn.dataset.key = col.key
        const label = document.createElement('span')
        label.textContent = col.label ?? col.key
        const ind = document.createElement('span')
        ind.className = 'sort-ind'
        ind.setAttribute('aria-hidden', 'true')
        btn.append(label, ind)
        btn.addEventListener('click', () => this.#cycleSort(col.key))
        th.append(btn)
      } else {
        th.textContent = col.label ?? col.key
      }
      if (col.resizable !== false) th.append(this.#buildResizer(col, headRow.children.length))
      headRow.append(th)
    })
    this._thead.append(headRow)

    const filterable = this.#columns.some(c => c.filterable)
    if (filterable) {
      const row = document.createElement('tr')
      row.className = 'filters'
      this.#columns.forEach(col => {
        const th = document.createElement('th')
        this.#applyWidth(th, col)
        if (col.filterable) th.append(this.#buildFilter(col))
        row.append(th)
      })
      this._thead.append(row)
    }
    this._clear.hidden = !filterable && !this.hasAttribute('searchable')
    this.#updateSortIndicators()
  }

  #buildFilter(col) {
    let el
    const type = col.type ?? 'text'
    if (type === 'number') {
      el = document.createElement('r-input-number')
      el.setAttribute('value', '')
      el.addEventListener('change', e => { e.stopPropagation(); this.#setColFilter(col.key, el.value) })
    } else if (type === 'date') {
      el = document.createElement('div')
      el.className = 'date-range'
      const range = {}
      const inputs = []
      ;[['from', 'From'], ['to', 'To']].forEach(([part, label]) => {
        const input = document.createElement('r-input-date')
        input.setAttribute('label', label)
        input.addEventListener('change', e => {
          e.stopPropagation()
          range[part] = input.value
          update()
        })
        inputs.push(input)
        el.append(input)
      })
      const clear = document.createElement('r-button')
      clear.className = 'date-clear'
      clear.setAttribute('ghost', '')
      clear.hidden = true
      clear.textContent = 'Clear dates'
      clear.addEventListener('click', () => {
        inputs.forEach(i => { i.value = '' })
        range.from = range.to = ''
        update()
      })
      const update = () => {
        const active = !!(range.from || range.to)
        clear.hidden = !active
        this.#setColFilter(col.key, active ? { from: range.from || '', to: range.to || '' } : '')
      }
      el.append(clear)
    } else if (type === 'select') {
      el = document.createElement('r-select')
      this.#selectEls.set(col.key, el)
      this.#fillSelect(el, col)
      el.addEventListener('change', e => { e.stopPropagation(); this.#setColFilter(col.key, el.value) })
    } else {
      el = document.createElement('r-input-text')
      el.setAttribute('placeholder', 'Filter…')
      el.addEventListener('input', () => this.#setColFilter(col.key, el.value))
    }
    el.setAttribute('aria-label', `Filter ${col.label ?? col.key}`)
    return el
  }

  /* ── column resizing ─────────────────────────── */

  /* First resize freezes every column to its current pixel width and switches to fixed layout */
  #freezeWidths() {
    if (this._colgroup) return
    const ths = [...this._thead.querySelectorAll('tr:first-child th')]
    const widths = ths.map(th => th.getBoundingClientRect().width)
    this._colgroup = document.createElement('colgroup')
    widths.forEach(w => {
      const c = document.createElement('col')
      c.style.width = `${w}px`
      this._colgroup.append(c)
    })
    this._table.prepend(this._colgroup)
    this._table.style.tableLayout = 'fixed'
    this.#syncTableWidth()
  }

  #resetWidths() {
    this._colgroup?.remove()
    this._colgroup = null
    this._table.style.tableLayout = ''
    this._table.style.width = ''
  }

  #syncTableWidth() {
    const total = [...this._colgroup.children].reduce((sum, c) => sum + parseFloat(c.style.width), 0)
    this._table.style.width = `${total}px`
  }

  #setColWidth(idx, px) {
    const th = this._thead.querySelectorAll('tr:first-child th')[idx]
    const min = parseFloat(getComputedStyle(th).minWidth) || 48
    this._colgroup.children[idx].style.width = `${Math.max(min, px)}px`
    this.#syncTableWidth()
  }

  #emitResize(idx) {
    this.dispatchEvent(new CustomEvent('column-resize', {
      detail: { key: this.#columns[idx].key, width: parseFloat(this._colgroup.children[idx].style.width) },
      bubbles: true, composed: true
    }))
  }

  #buildResizer(col, idx) {
    const h = document.createElement('span')
    h.className = 'resizer'
    h.tabIndex = 0
    h.setAttribute('role', 'separator')
    h.setAttribute('aria-orientation', 'vertical')
    h.setAttribute('aria-label', `Resize ${col.label ?? col.key} column`)
    h.addEventListener('click', e => e.stopPropagation())
    h.addEventListener('pointerdown', e => {
      e.preventDefault()
      this.#freezeWidths()
      const startX = e.clientX
      const startW = parseFloat(this._colgroup.children[idx].style.width)
      h.setPointerCapture(e.pointerId)
      h.classList.add('active')
      this.classList.add('resizing')
      const move = ev => this.#setColWidth(idx, startW + ev.clientX - startX)
      const up = () => {
        h.removeEventListener('pointermove', move)
        h.removeEventListener('pointerup', up)
        h.removeEventListener('pointercancel', up)
        h.classList.remove('active')
        this.classList.remove('resizing')
        this.#emitResize(idx)
      }
      h.addEventListener('pointermove', move)
      h.addEventListener('pointerup', up)
      h.addEventListener('pointercancel', up)
    })
    h.addEventListener('keydown', e => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
      e.preventDefault()
      this.#freezeWidths()
      const cur = parseFloat(this._colgroup.children[idx].style.width)
      this.#setColWidth(idx, cur + (e.key === 'ArrowRight' ? 16 : -16))
      this.#emitResize(idx)
    })
    return h
  }

  #applyWidth(th, col) {
    if (col.width) th.style.width = col.width
    if (col.minWidth) th.style.minWidth = col.minWidth
  }

  #fillSelect(el, col) {
    el.innerHTML = ''
    const any = document.createElement('option')
    any.value = ''
    any.textContent = 'All'
    el.append(any)
    this.#selectOptions(col).forEach(o => {
      const opt = document.createElement('option')
      opt.value = o.value
      opt.textContent = o.label
      el.append(opt)
    })
  }

  /* Re-derive select filter options from new data, keeping the current value when still valid */
  #refreshSelectFilters() {
    let dropped = false
    this.#selectEls.forEach((el, key) => {
      const col = this.#columns.find(c => c.key === key)
      if (!col) return
      this.#fillSelect(el, col)
      const current = this.#colFilters[key] ?? ''
      const valid = current === '' || this.#selectOptions(col).some(o => o.value === current)
      if (!valid) { delete this.#colFilters[key]; dropped = true }
      /* r-select clones its options in a mutation observer microtask */
      queueMicrotask(() => { el.value = valid ? current : '' })
    })
    if (dropped) this.#emitFilter()
  }

  #selectOptions(col) {
    const opts = col.options ?? [...new Set(this.#data.map(r => r[col.key]).filter(v => !EMPTY(v)))].sort()
    return opts.map(o => (typeof o === 'object' ? o : { value: String(o), label: String(o) }))
  }

  #syncToolbar() {
    this._search.hidden = !this.hasAttribute('searchable')
    this._clear.hidden = !this.hasAttribute('searchable') && !this.#columns.some(c => c.filterable)

    const groupable = this.#columns.filter(c => c.groupable)
    this._group.hidden = groupable.length === 0
    this._group.innerHTML = ''
    if (groupable.length) {
      const none = document.createElement('option')
      none.value = ''
      none.textContent = 'None'
      this._group.append(none)
      groupable.forEach(c => {
        const opt = document.createElement('option')
        opt.value = c.key
        opt.textContent = c.label ?? c.key
        this._group.append(opt)
      })
      /* r-select clones its options in a mutation observer microtask */
      queueMicrotask(() => { this._group.value = this.#groupBy })
    }
  }

  #cycleSort(key) {
    const cur = this.#sort
    if (!cur || cur.key !== key) this.sort = { key, dir: 'asc' }
    else if (cur.dir === 'asc') this.sort = { key, dir: 'desc' }
    else this.sort = null
  }

  #updateSortIndicators() {
    this._thead.querySelectorAll('tr:first-child th').forEach((th, i) => {
      const col = this.#columns[i]
      const active = this.#sort && col && this.#sort.key === col.key
      th.setAttribute('aria-sort', active ? (this.#sort.dir === 'asc' ? 'ascending' : 'descending') : 'none')
      const ind = th.querySelector('.sort-ind')
      if (ind) ind.textContent = active ? (this.#sort.dir === 'asc' ? '▲' : '▼') : '↕'
    })
  }

  /* ── data pipeline: filter → sort → group ────── */

  #matches(row) {
    const q = this.#search.trim().toLowerCase()
    if (q && !this.#columns.some(c => this.#cellText(c, row[c.key]).toLowerCase().includes(q))) return false

    return this.#columns.every(col => {
      if (!col.filterable || !(col.key in this.#colFilters)) return true
      const f = this.#colFilters[col.key]
      const v = row[col.key]
      switch (col.type ?? 'text') {
        case 'number': return Number(v) === f
        case 'date': {
          const d = this.#dateStr(v)
          return !!d && (!f.from || d >= f.from) && (!f.to || d <= f.to)
        }
        case 'select': return String(v) === f
        default:       return this.#cellText(col, v).toLowerCase().includes(String(f).trim().toLowerCase())
      }
    })
  }

  #compare(col, a, b) {
    switch (col.type ?? 'text') {
      case 'number': return Number(a) - Number(b)
      case 'date':   return this.#dateStr(a).localeCompare(this.#dateStr(b))
      default:       return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' })
    }
  }

  #sorted(rows) {
    if (!this.#sort) return rows
    const col = this.#columns.find(c => c.key === this.#sort.key)
    if (!col) return rows
    const dir = this.#sort.dir === 'desc' ? -1 : 1
    /* Empty values always sort last; Array.prototype.sort is stable */
    return [...rows].sort((x, y) => {
      const a = x[col.key], b = y[col.key]
      if (EMPTY(a) && EMPTY(b)) return 0
      if (EMPTY(a)) return 1
      if (EMPTY(b)) return -1
      return dir * this.#compare(col, a, b)
    })
  }

  #groups(rows) {
    const col = this.#columns.find(c => c.key === this.#groupBy)
    if (!col) return null
    const map = new Map()
    rows.forEach(r => {
      const label = this.#cellText(col, r[col.key])
      if (!map.has(label)) map.set(label, [])
      map.get(label).push(r)
    })
    return [...map.entries()].sort(([a], [b]) => {
      if (a === '') return 1
      if (b === '') return -1
      return this.#compare(col, a, b)
    })
  }

  /* ── body ────────────────────────────────────── */

  #renderBody() {
    this._tbody.innerHTML = ''
    const rows = this.#sorted(this.#data.filter(r => this.#matches(r)))
    const total = this.#data.length
    this._count.textContent = total ? `${rows.length} of ${total} rows` : ''

    const span = Math.max(this.#columns.length, 1)
    if (!rows.length) {
      const tr = document.createElement('tr')
      const td = document.createElement('td')
      td.className = 'empty'
      td.colSpan = span
      td.textContent = total ? 'No results' : 'No data'
      tr.append(td)
      this._tbody.append(tr)
      return
    }

    const groups = this.#groups(rows)
    if (!groups) {
      rows.forEach(r => this._tbody.append(this.#rowEl(r)))
      return
    }
    groups.forEach(([label, items]) => {
      const collapsed = this.#collapsed.has(label)
      const tr = document.createElement('tr')
      tr.className = 'group-row'
      tr.tabIndex = 0
      tr.dataset.group = label
      tr.setAttribute('aria-expanded', String(!collapsed))
      const td = document.createElement('td')
      td.colSpan = span
      const wrap = document.createElement('span')
      wrap.className = 'group-label'
      const chev = document.createElement('span')
      chev.className = 'chevron'
      chev.setAttribute('aria-hidden', 'true')
      chev.textContent = collapsed ? '▸' : '▾'
      const text = document.createElement('span')
      text.textContent = label === '' ? '(empty)' : label
      const badge = document.createElement('r-badge')
      badge.textContent = items.length
      wrap.append(chev, text, badge)
      td.append(wrap)
      tr.append(td)
      this._tbody.append(tr)
      if (!collapsed) items.forEach(r => this._tbody.append(this.#rowEl(r)))
    })
  }

  #rowEl(row) {
    const tr = document.createElement('tr')
    tr.className = 'row'
    tr._row = row
    if (this.hasAttribute('selectable')) {
      tr.tabIndex = 0
      const isSel = this.#hasSelection && this.#rowId(row) === this.#selectedId
      tr.setAttribute('aria-selected', String(isSel))
    }
    this.#columns.forEach(col => {
      const td = document.createElement('td')
      td.textContent = this.#cellText(col, row[col.key])
      tr.append(td)
    })
    return tr
  }

  #onBodyClick(e) {
    const tr = e.target.closest('tr')
    if (!tr) return
    if (tr.classList.contains('group-row')) {
      const label = tr.dataset.group
      if (this.#collapsed.has(label)) this.#collapsed.delete(label)
      else this.#collapsed.add(label)
      this.#renderBody()
      this._tbody.querySelector(`tr.group-row[data-group="${CSS.escape(label)}"]`)?.focus()
      return
    }
    if (!this.hasAttribute('selectable') || !tr._row) return
    const wasSelected = this.#hasSelection && this.#rowId(tr._row) === this.#selectedId
    if (wasSelected) this.clearSelection()
    else this.#select(tr._row)
    this.#focusRow(tr._row)
  }

  #focusRow(row) {
    const id = this.#rowId(row)
    ;[...this._tbody.querySelectorAll('tr.row')].find(t => this.#rowId(t._row) === id)?.focus()
  }
}

customElements.define('r-table', RTable)
