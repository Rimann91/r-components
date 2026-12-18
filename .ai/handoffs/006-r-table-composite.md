# Session Handoff — 006

**Date**: 2026-12-18  
**Session scope**: New `r-table` advanced table composite

---

## What was accomplished

- Created `src/composites/` tier with `table.js` (`r-table`): sortable columns (asc/desc/none, type-aware), global search + per-column filters (text/number/date/select via existing primitives), single-level grouping with collapsible headers and `r-badge` counts, single-row selection with highlight
- `r-input-text` gained `value` getter/setter
- Doc page `doc/table.html`, import in `doc/doc.js`, new "Composites" nav section in `index.html`
- ADR-016 added; `context.md` updated

---

## Notes

- Selected row is exposed as `table.selected` (plain object copy) and via the `selection-change` event; persists across sort/filter/group when `row-key` is set
- Events: `sort-change`, `filter-change`, `group-change`, `selection-change`
- Date filters use `r-input-date`, which cannot be cleared except via "Clear filters" (rebuilds the filter row)
- Verified manually in the browser (sort, filters, grouping, collapse, selection, empty states)

---

## Next session starting points

- Pagination, multi-select, aggregates, multi-level grouping for `r-table`
- Navigation composites: Tabs, Breadcrumb, Pagination
- Input variants: Search input, Phone input, Time-only input

---

## Key files touched

| File | What changed |
|---|---|
| `src/composites/table.js` | New |
| `src/primitives/inputText.js` | Added `value` getter/setter |
| `doc/table.html`, `doc/doc.js`, `index.html` | Doc page, import, nav |
| `.ai/context.md`, `.ai/decisions.md` | Inventory, ADR-016 |
