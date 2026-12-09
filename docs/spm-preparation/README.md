# Compact SPM preparation

The SPM stage now shows at most five distinct subject highlights from the existing top three Post-SPM options and top three degree options. Selecting one programme scopes the highlights and details to that programme. Programme ranking and eligibility logic are unchanged.

No grade is selected across programmes. A selected programme shows an exact grade only when its displayed qualification routes consistently require that same unconditional SPM subject grade. Alternatives, differing grades and route-dependent subjects instead direct students to the full conditions.

Full requirements are collapsed initially, grouped by programme and qualification route, and rendered through the existing RequirementRecord component. Original rules, minimum counts, AND/OR groups, supplementary conditions and official source references are retained. Form 3 grades remain in Your Current Academic Strengths, not in the SPM cards.

## Changed implementation files

- src/EducationRoadmap.jsx
- src/SpmPreparation.jsx
- src/spmPreparation.js
- src/spm-preparation.css
- tests/node/spmPreparation.test.js
- scripts/test-spm-preparation.js

No database, API, Decision Tree, recommendation ranking or student-record changes.

## Verification

- `npm run build`: passed (existing bundle-size warning).
- `npm test`: 158 passed, zero failed; includes 10 new preparation-summary tests.
- Live authenticated browser checks: BM/English at 360, 768 and 1440 pixels; five unique cards; collapsed default; all six programme groups (three per stage), qualification routes, requirement records and official links accessible; no horizontal overflow when collapsed or expanded.
- Live Post-SPM and degree selection: details scoped to the selected programme; exact card grades compared with the presentation model; expansion resets after clearing selection.
- No JavaScript page errors and no API writes during browser tests. Database access was read-only.
- Core recommendation and comparison unit tests passed. This task does not retest every unrelated application module.

Browser report: tests.json. Screenshots: en-360.png through bm-1440.png.

To repeat the browser checks with existing local services running:

```powershell
$env:EDUPATH_PLAYWRIGHT_MODULE='C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs'
node scripts/test-spm-preparation.js
```

The browser script requires an existing active student whose live roadmap has structured targets; it does not create test accounts or alter stored grades.
