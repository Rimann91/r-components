# Session Handoff — 007

**Date**: 2026-12-18  
**Session scope**: `r-table` follow-up fixes

---

## What was accomplished

- **Stale select filters fixed**: derived `select` filter options are now re-derived whenever `data` is set; the current value is kept if still present, otherwise the filter is dropped (and `filter-change` fires)
- **Column widths**: columns accept `width` / `minWidth` (any CSS length); unsized columns share the remaining space
- **Date filter is now a From/To range** (two compact stacked `r-input-date`s, either bound optional); `filters.columns[key]` is `{ from, to }` for date columns
- Doc page updated (notes column demo, width/minWidth, range filter, derived options)

---

## Notes

- `r-input-date` still can't be cleared individually; "Clear filters" resets
- Verified in browser: option refresh with value kept/dropped, range filtering, layout
