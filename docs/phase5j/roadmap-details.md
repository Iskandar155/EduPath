# Roadmap details regression checks

The old inline disclosure triggered a grid-column override spanning the whole row. Route cards also mounted every stream, offering and link inline. At 1440 px in the isolated journey harness, opening the first Computing diploma changed it from 337 × 572 to 1036 × 922 px. Siblings moved from y=154 to y=1088. With the dialog, all three cards measured 337 × 225 px for post-SPM and 337 × 231 px for degrees, unchanged through opening and closing. These are measurements, not fixed CSS sizes.

## Which evidence belongs here?

- The direct requirements array and the saved admission review serve different purposes. An array of length zero does **not** mean the guide has no conditions. In particular, UTHM #288 had guide links outside the old disclosure while the inner requirements section said unavailable. The UI now presents both layers in the same place.
- Match direct clauses by offering, provider domain, session and award code. Show available guide notes separately from direct records. A verified clause does not certify all routes. An undated or programme-level reference does not establish current campus eligibility.
- Use a general route's own data. A related degree reference is shown separately, restricted to its stored route and requirement IDs. Preferences remain tied to an exact programme and site. A saved plan does not fetch current conditions.
- The admin inspector requests the existing protected site details only when expanded. This is a read, not an approval or publication.
- The PDF uses the saved records even for pre-planning snapshots. Guide notes can exist without a routes array. No model, catalogue or database migration is involved.

## Repeat in Windows CMD

Use the [prepared workstation and isolation instructions](README.md). For real catalogue reads, use the original local Phase 5I catalogue, Edge, a local Playwright module and an available loopback port 5319. Do not point the write tests at the live database.

```cmd
cd /d C:\laragon\www\EduPath
node scripts\audit-5h.mjs --phase5i
node scripts\check-roadmap-dialog.mjs
node scripts\check-admissions-5i.mjs
node --test tests/node/unifiedAdmission.test.js
node --test --test-concurrency=1 tests/node/*.test.js
```

The dialog check supplies only read methods to the roadmap generator. It renders the React journey with synthetic grades and asserts all six desktop card rectangles, keyboard focus, scroll lock and restoration, named and general Foundation, Matriculation, STPM, exact campus switching, source links, both languages, and 1440/768/390/360 px layouts. The integration suite in [validation.md](validation.md) additionally uses isolated synthetic accounts for Save, retry, History, ownership and PDF. Run large browser and ML suites separately on memory-constrained machines.
