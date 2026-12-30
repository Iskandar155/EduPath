# EduPath — Form 3 Education and Career Planner

Existing React/Vite frontend, Express API, Prisma/MySQL database, JWT authentication and Tailwind/custom CSS. Laravel scaffold files remain in the repository but are not the active React/Express application.

## Public repository notice

Read [publication safety and excluded assets](docs/PUBLIC-REPOSITORY.txt) before setup or publishing changes. Private student data and research evidence are intentionally excluded. A public clone can build the frontend but needs a configured MySQL schema, reference catalogue and accounts for the full local workflow. DeepSeek ranking is restricted to a separate synthetic test database and explicitly allowed synthetic accounts.

## Run the existing project

Start MySQL and Nginx in Laragon, then run from PowerShell:

```powershell
cd C:\laragon\www\EduPath
npm install
npm run prisma:generate
npm run db:check
npm run dev
```

Keep the development process running. Nginx returning 502 usually means Vite (5173) or Express (4000) is stopped.

- Frontend: http://localhost:5173
- Database-backed health: http://localhost:4000/api/health
- Laragon domain: http://edupath.test:8080
- Proxied health: http://edupath.test:8080/api/health

The hosts file must resolve edupath.test to 127.0.0.1. Nginx uses the existing C:\laragon\etc\nginx\sites-enabled\edupath.test.conf. It proxies /api and /uploads to 4000 and other requests, including HMR WebSockets, to 5173.

## Environment

Keep the existing .env; never overwrite it as an installation step. Required values are DATABASE_URL, JWT_SECRET, PORT=4000, CLIENT_ORIGIN containing both local frontend/domain origins, and VITE_API_URL=/api. The database checker prints only host/database metadata, never passwords or secrets. JWT_SECRET has no insecure fallback.

No shared login credentials are distributed in this public repository. Use your own account and keep administrator credentials private. Startup does not create accounts or change passwords.

## Database safety

Startup never migrates, seeds or resets data. db:setup only generates Prisma Client and checks the existing database.

Academic Result History requires migration `20261223000100_academic_result_snapshots`.
Check the target and migration status first. For a deployment with pending migrations,
verify a restorable backup and review **all** pending SQL on an isolated copy before
running `npx prisma migrate deploy`, then `npx prisma generate` and
`npx prisma migrate status`. Do not reapply an existing migration. The snapshot
table has no historical backfill. Current grades remain the recommendation input.
See [Phase 5 verification](docs/phase5e/README.txt) for test evidence and release gates.

```powershell
npx prisma validate
npx prisma migrate status
```

Optional reference seeding requires explicit approval after reviewing prisma/seed.js:

```powershell
npm run prisma:seed -- --approved
```

Do not run that command without approval. It inserts missing reference records only, skips existing keys, and never creates/replaces accounts, passwords, grades, answers, recommendations, favorites or reports. Programme records are deliberately not seeded: verified programme/university mappings are required. Existing records are never silently corrected. Existing questions keep their original options.

## Course recommendations and Education Roadmap

React routes the sidebar and dashboard to `/student/roadmap`. The authenticated Express capability endpoint controls the choices; there is no independent Vite switch. With the course workflow enabled:

- **From Career Assessment** uses the latest completed current questionnaire (15 Likert items, three per field). Choose explicitly between equally high fields. Reopening an older result does not make it current.
- **Create Custom Roadmap** uses the student's own choice, even without a completed assessment. Both modes support Computing, ICT, Business Studies (`BUSINESS_STUDIES`), Accounting and Engineering. Grades never override this choice.
- Both entries generate **one plan without requiring a course choice**: Form 3 grades → Form 4 & 5 preparation → up to three post-SPM alternatives → up to three degrees → sourced careers. Named offerings and qualification routes are distinct. DeepSeek ranks a bounded shortlist for authorized synthetic accounts only. Other accounts can explore unranked catalogue references. Use Next options or Explore to go beyond three. Incomplete offerings appear separately for browsing only. Requirements are planning references, not SPM assessments or guaranteed progression.
- Open an offering for its own requirements, explore other courses, or mark an optional campus preference. The server rechecks ownership and evidence on explicit Save. History, dashboard and PDF use the frozen `decisionTrace.unifiedRoadmap`, including both groups. [Phase 5C](docs/phase5c/README.txt) describes API contracts, reproducible checks and limitations.
- Existing six-stage plans (`decisionTrace.courseRoadmap`), classic snapshots and PDFs remain readable without the new flags. The direct `/student/course-preview` route retains the prior course-first flow. Classic academic rules and hybrid field guidance are **not** the fitted course model.

### Local flags (Windows CMD)

Start Laragon MySQL and run `npm run dev` once. This starts Vite and the loopback-only Express launcher. Python is no longer needed to generate a unified Roadmap. See [E.2 configuration, safety gates and verification](docs/deployment/deepseek-integration.md) before any paid test. Never place a provider secret in a Vite variable.

The approved Phase 4 Education Roadmap interface requires the backend setting `COURSE_RECOMMENDATION_PREVIEW_ENABLED=true`. The local launcher defaults this flag to `true` only when it is not explicitly set. Direct API and production starts do not receive the local launcher defaults, so an unset flag can leave the authenticated Roadmap capability disabled. Keep any local override in the ignored `.env` or process environment; never commit `.env`.

After every backend restart, check the authenticated `GET /api/student/course-recommendations/capabilities` endpoint and confirm its response contains `"enabled": true` before verifying `/student/roadmap`. Do not troubleshoot the Roadmap UI as a visual regression until this runtime capability check succeeds.

For the catalogue-reference workflow in an existing installation:

```cmd
cd /d C:\laragon\www\EduPath
set "COURSE_RECOMMENDATION_PREVIEW_ENABLED=true"
npm run dev
```

### Historical Decision Tree research (not the active ranker)

`server/fiveFieldCourseModel.js` checks identity and evidence hashes. For the original pilot, the local Python bridge invokes the fitted scikit-learn DecisionTreeClassifier in `machine_learning/five_field_experiment_v1/run-v1/combined.joblib` using recorded grades and course-specific subject emphasis. Its matching `run-v1/source.json` is intentionally private. Do not bypass integrity checks or substitute unrelated files.

The original pilot covers **13 exact degree offerings**: Computing 3, ICT 2, Business 3, Accounting 2, Engineering 3. No diplomas are predicted. It can show up to three distinct programmes, preserving ties and abstaining where evidence is insufficient. Non-pilot options remain reference choices, not invented predictions. Only Computing and Business showed different within-field tiers in the [Phase 5A audit](docs/phase5a/audit-report.txt).

The previous unified roadmap used [Phase 5F](docs/phase5f/README.txt) catalogue-tree-v2 in local development when the experimental catalogue is available and verified: **36 programmes / 62 exact offerings**, including **16 diplomas / 36 diploma offerings**. The [Phase 5E audit and review guide](docs/phase5e/README.txt) (14 December 2026) counts **148 named programmes / 270 offerings** plus five broad pathway records, including both KPM STPM streams. Admins can inspect the coverage panel in programme management and download a local proposal for separate source review. This does not publish a mapping. The original catalogue-tree-v1 has profiles for **20 programmes / 28 offerings**, including six diploma programmes. These are partial research assumptions, not assessments of every course. It requires the original private source and the frozen catalogue evidence. [Coverage, evaluation and reproduction](docs/phase5d/README.txt).

Training labels were generated by a synthetic simulation policy. Subject emphasis is a research assumption, not an official university requirement. Agreement with simulated labels is not evidence of real educational success or an admission probability. See [Phase 5B](docs/phase5b/README.txt) for the navigation, reporting and regression checks.

## Functions

- Normalized-email registration/login, bcrypt hashes, eight-hour JWTs, role guards and profile refresh.
- Remember me uses localStorage; unchecked sessions use sessionStorage. Logout clears both. Expired tokens clear the session; temporary API failures offer retry.
- Profile, bio/interests/aspirations, date validation, signature-checked PNG/JPEG/WebP uploads, academic results, saved assessment/reassessment.
- Recommendation page, roadmap, field comparison from catalogue data, history, historical snapshots, owner-scoped PDF reports and printing.
- Admin database metrics/trends, student/resource CRUD, input validation, search/status/pagination, programme relationship selectors, university prerequisites, and report previews/downloads from live database data.
- Student passwords can be changed in Settings; administrators can set a student password in the student editor.
- Deletes are confirmed by the UI. Students/reference records with dependent information must be deactivated rather than deleted to preserve data.
- Email recovery, email notifications, report scheduling, download analytics and historical system audit logs are not configured. The UI says so instead of displaying fake controls or statistics.
- Admin reports contain current database rows at preview/download time, not immutable historical snapshots. Student recommendations generated by the updated engine do preserve snapshots.

## Verification

```powershell
node --test --test-concurrency=2 tests/node/*.test.js
npm run build
npm run db:check
```

The full local test suite assumes authorized research artifacts. For focused checks without the private five-field bundle, run `node --test tests/node/workflowConsistency.test.js tests/node/reports.test.js tests/node/studentScope.test.js`. Browser tests require a local Playwright installation and Edge. Do not run database-writing integration scripts against student records; use a separate disposable synthetic database.

### Visual regression

After each development phase, recheck previously approved interfaces visually in the actual application, including Student Dashboard, Education Roadmap (My Roadmap and Compare Pathways), and Academic Results. Compare against their approved references or screenshots at matching viewport, zoom, and device scale; include responsive sizes when relevant. A successful build or test run does not replace this visual check.

No JavaScript lint or TypeScript setup exists; do not describe those checks as passed. The Laravel PHPUnit example tests do not test the active React/Express application.

Earlier phase reports describe their original implementations, not the current navigation or coverage.
