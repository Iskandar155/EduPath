# Bilingual Career Interest and Skills Assessment

Implementation and final verification: 21 October 2026.

## What changed

The existing student shell, navigation, authentication, profile, Academic Results
CRUD, recommendation history and reporting remain in place. Career Assessment now
uses a dedicated responsive component inside that shell.

The old implementation stored translated answer labels, allowed more than two
choices, overwrote a student's previous answers, and immediately attempted
recommendation generation at the final question. Missing academic records could
therefore prevent a student from reaching any assessment result.

The replacement flow is:

Introduction/history → start or resume saved draft → ten questions → review/edit
→ submit → interest/skills results → academic-based recommendations when possible.

### Files modified

| File | Change |
| --- | --- |
| `src/App.jsx` | Mount the new assessment inside the existing student shell; use an accurate higher-education heading for programmes that may include Foundation/Certificate as well as Diploma/Degree. |
| `src/api.js` | Preserve API error codes for localised assessment messages. |
| `server/index.js` | Register new routes; use completed bilingual attempts in the existing recommendation endpoint; reflect draft progress; protect students with assessment history from cascading admin deletion. |
| `server/decisionTree.js` | Accept authoritative six-category scores; separate health/engineering/technology programme fields; preserve legacy behavior; prevent strong STEM grades from excluding creative pathways in the new assessment. |
| `prisma/schema.prisma` | Add `AssessmentAttempt` and its user relation. |
| `scripts/test-integration.js` | Add assessment scenarios to the existing rollback-only suite; print diagnostic stack locations on failure without credentials. |

### New files/components

| File | Purpose |
| --- | --- |
| `shared/assessment.js` | Versioned, exact owner-supplied ten-question BM/EN bank; six options each; stable IDs, categories, skills, translated study-field suggestions. |
| `server/assessmentScoring.js` | Strict answer validation, deterministic scoring/ranking/ties, self-reported skill and preference extraction. |
| `server/assessmentRoutes.js` | Authenticated student-scoped draft/history/submission APIs and catalogue-backed recommendation generation. |
| `src/CareerAssessment.jsx` | Introduction, language selector, question cards, review, results, saved-answer viewer, retake and history. Includes `AssessmentResults` and a small existing-style button wrapper. |
| `src/assessment.css` | Scoped responsive styling; no redesign of unrelated pages. |
| `prisma/migrations/20261020000100_assessment_attempts/migration.sql` | Additive table, indexes and foreign key. |
| `tests/node/assessment.test.js` | Eight additional unit tests, including multiple scenarios within each test. |
| `scripts/assessment-integration-cases.js` | Additional real-MySQL HTTP cases inside the rollback-only transaction. |
| `docs/CAREER-ASSESSMENT-IMPLEMENTATION.md` | This handoff report. |
| `docs/screenshots/assessment-results-desktop.png` | Desktop proof using a temporary QA student. |
| `docs/screenshots/assessment-results-mobile.png` | Mobile proof using a temporary QA student. |

Vite also regenerated the build outputs under `dist/`.
No `.env`, Nginx virtual host, hosts file, seed, or existing reference catalogue
records were edited for this module.

## Database changes and safety

Explicit user approval was obtained before applying the migration or running
rollback-only database tests.

The existing schema was compared against the proposed schema. The only required
schema difference was the new table. The database already contained the initial
tables but did not yet have Prisma migration tracking. The initial migration was
therefore **marked applied**, not executed again. The new migration was then
deployed normally.

`AssessmentAttempt` stores:

- UUID attempt ID and authenticated `userId`.
- Questionnaire version.
- Question ID → selected stable answer IDs in JSON, e.g. `Q1: ["Q1_A"]`.
- Server-computed scores, rankings, primary/secondary interests, ties, skills and preferences.
- Current question/review position and optimistic-concurrency revision.
- Creation, update and completion timestamps.
- Nullable unique `activeUserId`: one resumable draft per student; released at submission.

Completed attempts cannot be edited. Retaking creates a separate attempt.
Recommendations continue to use the existing `Recommendation` table. Each new
recommendation records the owning assessment attempt ID and immutable academic,
assessment and catalogue snapshots in `decisionTrace`. Re-generation adds a new
recommendation rather than overwriting history.

Legacy `CareerQuestion` and `CareerAnswer` records are untouched. Their previous
recommendations remain available in Recommendation History; they are not falsely
presented as new bilingual assessment attempts.

All temporary API/browser fixtures were rolled back. Automated tests hash every
application table before and after testing and reconnecting. Those hashes
matched. No reset, destructive migration, seed or data replacement was used.
No test-created assessment attempt was left behind.

## Scoring and skills

- All ten questions are mandatory; each accepts one or two distinct valid IDs.
- One selected answer contributes 1 point to its category.
- Two selected answers contribute 0.5 points each.
- Total = 10 points; category percentage = category points × 10.
- Categories are Technology, Health Science, Engineering, Business, Creative,
  and Education & Social.
- Tied categories share the same displayed rank. For deterministic
  primary/secondary labels, ties use the fixed category order listed above,
  explicitly disclosed in the results. Zero scores do not invent a secondary
  interest.
- Scores are calculated on the backend. Extra submitted scores, another
  student's ID, translated answer labels, duplicates and invalid IDs are rejected.
- Only selected Q4–Q7 options contribute self-reported strengths.
- Q8–Q10 provide study/career preferences.
- Neither the percentages nor the skills are admission probabilities, objective
  aptitude measurements, or validated predictions of career success.

Language defaults to BM. Switching languages does not affect IDs or scores.
The browser stores only the language preference; answers, progress and results
are stored in MySQL. Saving feedback is shown only after the server responds.

## Decision Tree integration

This is a **predefined decision tree**, not a trained machine-learning model.
No labelled training data, training process, model accuracy or validation metric
is claimed.

The server reads the student's currently saved subject rows, including custom
subjects. Missing subjects are not treated as failed grades. At least three
valid Form 3 grades are required for a recommendation, and STEM branches also
require comparable Mathematics and Science records. These requirements do not
prevent assessment completion.

Primary interest chooses the field branch; observed academic grades determine
its academic route. The existing 65/75 grade-index branch structure is retained
for legacy records; new creative assessments remain creative even with strong
STEM grades. New health and engineering interests do not silently become
computing recommendations.

Secondary interests inform suggested exploration fields. Selected skills and
career preferences are saved and shown as explanatory context, not independent
proof of aptitude or admission eligibility. They are not given invented
admission weights.

Only active MySQL catalogue programmes at UiTM, UTM, UTHM and UPSI are considered.
Package/pathway/programme names and careers come from the stored catalogue.
General routes are clearly separated from personalised matches. No matching
record produces an explicit unavailable-data message, not a fabricated programme.

Verified programme-specific prerequisites are checked through the existing
eligibility helper. Even when recorded grade thresholds are met, the result is
projected only: Form 3 results cannot establish current university eligibility.
When prerequisites are unverified or absent, eligibility remains unconfirmed.
Official catalogue names remain in their stored language; all assessment
instructions, descriptions, controls, explanations and validation messages have
BM/EN versions.

## API

Every endpoint below uses the existing JWT and STUDENT-role checks. Ownership
comes from the authenticated user, never a client-supplied student ID.

| Method | Path (after `/api`) | Purpose |
| --- | --- | --- |
| GET | `/student/assessments` | Own attempt history/draft list |
| POST | `/student/assessments` | Start a new draft or resume the current one |
| GET | `/student/assessments/:id` | Own attempt, associated recommendations and academic freshness |
| PUT | `/student/assessments/:id` | Save draft answers/position with revision checking |
| POST | `/student/assessments/:id/submit` | Validate all questions, calculate scores and complete attempt |
| POST | `/student/assessments/:id/recommendations` | Generate using that completed attempt and current academic rows |

Duplicate final submission does not create duplicate recommendations. Stale
draft saves return a conflict rather than silently overwriting another tab.
Concurrent start requests reuse the unique active draft.

## Verification

### Automated and database checks

- `npm test`: **18 tests passed** (10 existing + 8 new).
- `npm run test:integration`: **207 HTTP assertions passed**, plus hashing,
  ownership, bcrypt, database, PDF, upload and classifier assertions.
- `npm run build`: passed.
- `npx prisma validate`: passed.
- `npx prisma migrate status`: database schema up to date.
- `npm run db:check`: all models/tables/columns readable; reconnect passed.
- Existing student/admin functionality covered by the integration suite remained passing.
- No password values or JWT secrets are returned in assessment API responses.

The first expanded integration run correctly refused to create a STEM
recommendation because the preceding legacy test had intentionally deleted that
temporary student's Mathematics row. The new test fixture was corrected to
restore **its own** missing test row before asserting recommendation generation.
The application was not changed to bypass missing-grade validation.

### Requested scenarios

| Scenario | Evidence |
| --- | --- |
| 1. Open assessment | Browser: introduction shown in BM inside existing shell |
| 2–3. Switch BM/EN; translate all questions/options | Browser: all ten questions and six options checked in both languages |
| 4–6. One/two answers; reject third | Browser and backend validation tests |
| 7–8. Change answers; switch languages without losing answers | Browser: deselect, Previous, review editing, language switch |
| 9–11. Complete ten, review, submit | Browser: completed twice with different interests |
| 12. Correct scores | Unit/API tests; browser Technology 95%, Engineering 5% |
| 13. Correct skills | Unit/API tests; browser selected Q4–Q7 strengths |
| 14. MySQL persistence | Real Prisma queries during API/browser rollback tests |
| 15–16. Refresh and logout/login persistence | Browser: language, selections and completed results retained |
| 17. Personalised profiles | Six-category unit cases; separate Technology/Creative API and browser results |
| 18. Academic integration | Browser: finish without grades, save three grades, then generate |
| 19. Tree inputs | Unit/API snapshots assert actual current subject rows and canonical assessment inputs |
| 20. Course recommendations | Browser: stored matching programmes displayed; missing creative catalogue shown honestly |
| 21. Prerequisites | Unit tests for verified/weak/missing grades; browser unverified-prerequisite warning |
| 22. Retake preserves history | Browser: two completed attempts; first result still available; API immutability tests |
| 23. Mobile/tablet/desktop | Questions and results tested at 320, 390, 768 and 1366 px; no horizontal overflow; mobile review submitted successfully |

Browser tests used the existing isolated QA server on port 5190 and a temporary
student in a real MySQL transaction. Browser console contained no error entries
during that run. The QA tab/server were closed and all QA data rolled back.
Screenshot files show that temporary QA student, not a real student's results.

## Remaining limitations

- Existing university/programme mappings and prerequisites need administrator
  verification against approved official information. No university data were
  invented or silently seeded.
- Some categories have no matching programme in the current small catalogue.
  The application displays this limitation rather than recommending unrelated
  programmes.
- Vite reports a bundle-size advisory (>500 kB), not a build failure.
- Prisma reports that its existing `package.json#prisma` configuration is
  deprecated for a future major version; current generation/validation pass.
- Browser checks emulate viewport sizes; physical phone/tablet testing and a
  full laptop power-cycle were not performed. MySQL reads after reconnection
  and service restart were checked; application startup does not reset/seed data.
- Existing global navigation and older recommendation/PDF pages retain their
  original language; the new assessment and its result explanations are bilingual.

## Run locally

In Laragon, start MySQL and Nginx, then:

```powershell
cd C:\laragon\www\EduPath
npm run dev
```

URLs:

- Frontend: http://localhost:5173
- Local domain: http://edupath.test:8080
- Assessment: http://edupath.test:8080/student/career-assessment
- Backend health: http://localhost:4000/api/health
- Proxied health: http://edupath.test:8080/api/health

The migration is already applied on this database. Do not reset or reseed it.
After pulling the code into another correctly configured environment, inspect
its migration status before deciding whether deployment is needed.

Commands used for the approved one-time migration:

```powershell
npx prisma migrate resolve --applied 20260729000148_init
npx prisma migrate deploy
npx prisma generate
```

The `resolve` command above was specific to this database's verified existing
initial schema; it is not a general startup step.

Verification commands:

```powershell
npm test
npm run test:integration
npm run build
npx prisma validate
npx prisma migrate status
npm run db:check
```

Optional authorised rollback-only browser QA:

```powershell
node scripts/preview-academic-tests.js
```

That script prints temporary QA credentials; press Enter to close it and roll
back the fixtures. It is not the normal development server.
