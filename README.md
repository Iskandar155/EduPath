# EduPath — Form 3 Education and Career Planner

Existing React/Vite frontend, Express API, Prisma/MySQL database, JWT authentication and Tailwind/custom CSS. Laravel scaffold files remain in the repository but are not the active React/Express application.

## Public repository notice

Read [publication safety and excluded assets](docs/PUBLIC-REPOSITORY.txt) before setup or publishing changes. Private student data and research evidence are intentionally excluded. A public clone can build the frontend but needs a configured MySQL schema, reference catalogue and accounts for the full local workflow. ML is off by default and requires additional authorized evidence.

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

Startup never migrates, seeds or resets data. db:setup now only generates Prisma Client and checks the existing database. No migration was needed for these repairs.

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
- Both use `server/courseRecommendation.js` and the authenticated POST endpoints under `/api/student/course-recommendations/`: `preview`, `generate`, then explicit `save`. Choose a degree or diploma and an exact programme/campus offering. The default preview is a reference list, not an academic ranking.
- The six stages show saved Form 3 grades, preparation, future SPM conditions, post-SPM options, the destination and sourced career information where available. UiTM, UTM, UTHM and UPSI are the university scope. Alternative routes are not guaranteed progression. Form 3 grades do not establish admission eligibility.
- Save checks evidence and ownership, preserving the selected offering in `decisionTrace.courseRoadmap`. History and student PDFs remain accessible with either flag off. Classic comparison and older snapshots use separate formats; the classic academic rules and hybrid field guidance are **not** the fitted course model.

### Local flags (Windows CMD)

For the new workflow **without** ML, set these in the same terminal **before** starting the server. Defaults remain off. Restart your own dev process if already running; do not launch a second copy on the same ports.

```cmd
cd /d C:\laragon\www\EduPath
set "COURSE_RECOMMENDATION_PREVIEW_ENABLED=true"
set "COURSE_RECOMMENDATION_ML_EXPERIMENT_ENABLED=false"
npm run dev
```

For the optional five-field pilot, use the following instead, only with a trusted Python environment and matching private research evidence:

```cmd
cd /d C:\laragon\www\EduPath
set "COURSE_RECOMMENDATION_PREVIEW_ENABLED=true"
set "COURSE_RECOMMENDATION_ML_EXPERIMENT_ENABLED=true"
set "COURSE_RECOMMENDATION_MODEL=five-field-v1"
set "COURSE_RECOMMENDATION_PYTHON=%CD%\machine_learning\.venv\Scripts\python.exe"
npm run dev
```

The student must still tick the experimental ranking checkbox. Setting both booleans to `false` and restarting restores classic navigation. The older `phase4c` selector is not the five-field pilot.

### What the model can and cannot do

`server/fiveFieldCourseModel.js` checks identity and evidence hashes. The local Python bridge invokes the fitted scikit-learn DecisionTreeClassifier in `machine_learning/five_field_experiment_v1/run-v1/combined.joblib` using recorded grades and course-specific subject emphasis. Its matching `run-v1/source.json` is intentionally private. Do not bypass integrity checks or substitute unrelated files.

The pilot covers **13 exact degree offerings**: Computing 3, ICT 2, Business 3, Accounting 2, Engineering 3. No diplomas are predicted. It can show up to three distinct programmes, preserving ties and abstaining where evidence is insufficient. Non-pilot options remain reference choices, not invented predictions. Only Computing and Business showed different within-field tiers in the [Phase 5A audit](docs/phase5a/audit-report.txt).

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

No JavaScript lint or TypeScript setup exists; do not describe those checks as passed. The Laravel PHPUnit example tests do not test the active React/Express application.

Earlier phase reports describe their original implementations, not the current navigation or coverage.
