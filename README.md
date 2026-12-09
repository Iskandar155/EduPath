# EduPath — Form 3 Education and Career Planner

Existing React/Vite frontend, Express API, Prisma/MySQL database, JWT authentication and Tailwind/custom CSS. Laravel scaffold files remain in the repository but are not the active React/Express application.

## Public repository notice

Read [publication safety and excluded assets](docs/PUBLIC-REPOSITORY.txt) before setup or publishing changes. Private local data and researcher-adoption evidence are intentionally excluded. The five-field model binary is included, but its private integrity-checked evidence bundle is not; a fresh public clone does not reproduce that experimental run without authorized local artifacts. ML remains off by default. See [synchronization tests](docs/GITHUB-SYNC-TESTS.txt) for known legacy failures.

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

## Recommendation method and limitations

server/decisionTree.js is an explicit predefined classification tree, not a trained ML model. There is no labelled training dataset. Its labels are STEM_TECH_HIGH, TECHNICAL, CREATIVE_ARTS, BUSINESS, PEOPLE_EDUCATION and GENERAL_EXPLORATION.

Features are observed Form 3 grades, per-question choice.area frequencies (split equally when multiple answers are selected), and one extra signal per matching interest in the student's profile bio. Missing grades are not treated as failing grades. Additional Mathematics is preserved in the database but excluded from the Form 3 classifier. Academic grades are a proxy for strengths; the current questions are not a validated aptitude instrument.

The tree tests arts with lower STEM scores, business, people/education, technical interest with lower STEM scores, and STEM interest with stronger STEM scores, then returns general exploration when none matches. The original thresholds of 65/75 and subject/pathway codes are documented project rules, not experimentally trained thresholds. The alignment index is 60% dominant-interest share plus 40% academic grade index; it is neither classifier accuracy nor admission probability.

Every generated recommendation requires at least three grades and a complete assessment. It stores the branch trace, input snapshot, selected catalogue snapshot, warnings and eligibility explanation in the existing decisionTrace JSON column. GET endpoints never create recommendations. Historical records are retained and clearly identified.

Active database programmes are matched by field, diploma/degree level, active partner university and active linked pathway. The tree's preferred pathway takes priority where a matching programme exists; otherwise the selected programme's stored pathway is shown with an explanation. No matching catalogue record produces an explicit missing-data message. Careers come from the selected programme, not a fixed global list. The only supported universities are UiTM, UTM, UTHM and UPSI.

### Catalogue verification required

The old seed assigned programmes by alphabetical university index. Existing mappings (for example Computing & IT to UPSI and TESL to UTM) need an administrator to verify and correct using approved official data. No such records were overwritten during repairs.

Generic entryRequirements strings are unverified catalogue notes. Form 3 data can never establish current university eligibility. Optional structured rules can be entered in the university admin form using the existing JSON field:

```json
{
  "programmes": [{
    "programmeCode": "YOUR_EXISTING_PROGRAMME_CODE",
    "verified": true,
    "sourceUrl": "https://OFFICIAL_SOURCE",
    "subjects": [{"code": "EXISTING_SUBJECT_CODE", "minimumGrade": "B"}]
  }]
}
```

This illustrates structure only, not any university's official requirements. An administrator must supply verified evidence. Even then, comparable Form 3 grades produce a projection only; SPM, pre-university qualifications, interviews and other conditions must be checked later. Future pathways remain suggestions when data is missing.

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
npm test
npm run test:integration
npm run build
npm run db:check
```

Unit tests exercise tree branches and eligibility boundaries. Integration tests use real MySQL inside one rollback-only transaction, including temporary users/admins and reference records. They verify HTTP responses, bcrypt, JWT/ownership, validation, grades, assessments, recommendation history, PDFs, uploads, favorites, admin CRUD and password changes. All fixtures roll back; a fingerprint confirms existing records are unchanged after disconnect/reconnect. MySQL auto-increment counters may advance during rolled-back inserts, but no test records remain.

No JavaScript lint or TypeScript setup exists; do not describe those checks as passed. The Laravel PHPUnit example tests do not test the active React/Express application.

See docs/IMPLEMENTATION-REPORT.md for repair details, tests and outstanding data limitations.
