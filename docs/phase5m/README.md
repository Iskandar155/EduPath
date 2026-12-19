# EduPath Phase 5M — requirements and personal reminders

## Student workflow

1. In Education Roadmap → View Details, expand the relevant qualification route.
   The first route with programme-specific evidence is shown first in the list.
   Only PROGRAMME_SPECIFIC records supply the course highlights. University-wide
   conditions and subject-selection records keep their own scope. Conditions
   tied to a particular record stay with it; shared additional notes appear
   once within that route. Other pathways are alternatives, not cumulative gates.
   No specific clause means an explicit BM/English notice, not invented grades.
   The original wording, sources, campus/session checks, current verification
   status and saved snapshot are retained. This does not assess eligibility.
2. Open Planning → My Reminders (Peringatan Saya) → Create reminder. Choose a
   template or write your own title and description. Templates cover academic
   results, roadmap review, course requirements, academic preparation and career
   goals. Each is a localised starting point with no preselected date or deadline.
   Choose the category, date, time and enabled state, then save.
3. Cards group by overdue, due today (not yet overdue), upcoming, completed
   and disabled. Edit or disable pending items, mark complete, snooze a due
   reminder for 15 minutes (rounded up to a whole minute), or delete it.
   Completed reminders are final and may be deleted.
4. Open the bell to see notifications. Read one, mark all read, delete an alert
   or open its reminder. Opening an unread message also marks it read. Deleting
   an alert does not delete the reminder. Deleting a reminder removes its alert.
   Titles and descriptions are student text, not translated when the UI switches.

## Setup and data changes

Use a configured EduPath checkout with MySQL running. Stop its API before
regenerating Prisma Client on Windows if the query engine DLL is locked.
Check the target and pending migrations first. Do not reset, reseed or use
db push to upgrade an existing installation. From Windows CMD:

```cmd
cd /d C:\laragon\www\EduPath
npx prisma migrate status
npx prisma migrate deploy
npx prisma generate
npm run dev
```

Migration 20261219000100_student_reminders adds Reminder and
ReminderNotification, with user/due-time and pending-delivery indexes.
The existing User table needs no new column. Notification ownership is
derived through its unique reminderId, not a client-supplied user ID.
Cascade deletion goes from parent to child only. No catalogue, assessment,
model or roadmap migration or backfill. Templates are static UI defaults.

## API and delivery

- Authenticated active students only, under /api/student/reminders.
  GET lists the caller's reminders with their notifications; GET /unread
  returns the count. Both catch up due reminders for that user and are
  non-cacheable. POST creates, PUT /:id edits, PATCH /:id handles enable,
  snooze and complete, DELETE /:id deletes. PATCH /notifications/:id/read,
  PATCH /notifications/read-all and DELETE /notifications/:id manage alerts.
  Cross-student lookups return 404, admin access 403, invalid inputs 422.
- Dates and times are Malaysian wall time, Asia/Kuala_Lumpur (UTC+08:00).
  The API validates and round-trips dates (2000–2099) and HH:mm times.
  Prisma stores UTC instants. A past time intentionally becomes due immediately.
- startApi runs a sweep on startup and every 30 seconds. It also works with
  all browser windows closed while the API and MySQL run. Missed work is
  processed on restart or the next student read. The page and bell refresh
  on changes, tab visibility and a 30-second poll. Delivery is not real-time.
- A conditional transaction claims the exact still-pending due time and
  inserts the notification. A unique key prevents a second concurrent insert.
  Deleting a notification leaves notifiedAt intact. Rescheduling to a different
  time (including snooze) removes the old alert and clears the claim. Completion
  and disabling mark existing alerts read and prevent delivery. Re-enabling
  an already notified time does not duplicate it.
- Personal one-time reminders only. No push, email, SMS, externally scheduled
  university deadlines or application functionality. No independent OS service:
  a stopped API cannot deliver until restarted.

## Verification

The tests use Node's runner, the existing Python environment, local Playwright
with Edge and private synthetic markers. The local ML tests also need the
existing trusted evidence described in docs/PUBLIC-REPOSITORY.txt. A public
checkout alone does not supply those assets.

```cmd
node --test --test-concurrency=3 tests/node/*.test.js
for /f "delims=" %f in ('rg --files machine_learning -g "test*.py"') do @machine_learning\.venv\Scripts\python.exe "%f"
npm run build
node scripts/audit-public-stage.mjs
node scripts/audit-public-stage.mjs --local-identity-check
```

For browser testing, use fresh disposable synthetic databases with the current
schema, never real student accounts. Follow docs/phase5j/README.md to launch
the isolated API/UI on ports 4105/5275. Use a **different** ready fixture
for the demo launcher test. Do not commit the marker files. In a second CMD:

```cmd
set /p "EDUPATH_PLAYWRIGHT_MODULE=Path to local Playwright module: "
set /p "EDUPATH_5C_ISOLATION=Isolated environment.json: "
set /p "EDUPATH_DEMO_ENV=Separate demo environment.json: "
set EDUPATH_ISOLATED_PORTS=true
set EDUPATH_TEST_CATALOGUE_TREE=true
node --test --test-concurrency=1 tests/browser/*.test.js
node scripts/check-roadmap-dialog.mjs
```

The isolated reminder test refuses to write unless the fixture is ready and
the random synthetic credentials and JWT signatures match that installation.
It simulates the clock for one student in this disposable fixture only. Do not
reuse that fixture for real work. The modal script reads real catalogue evidence
without writing to MySQL.

### Local results

- Migration SQL checked first against two isolated synthetic schemas. User
  counts unchanged. Only the new migration was pending locally. Prisma deploy
  succeeded and the resulting schema diff was empty.
- Node 381/381, Python 158/158. Standalone modal check passed at 1440, 768,
  390 and 360 px, including CS110 offering 1648, route/scope order, original
  text, verification badges, missing evidence, campus switching and EN/BM.
- Production build passed (Vite chunk-size advisory). API and frontend
  started with npm run dev. A separate database-only check observed the
  running worker insert one unread alert after its due time without client
  polling for the test account.
- Public index audit: zero findings. The optional local-identity scan
  reported seven unchanged, previously published fixture files. Inspection
  confirmed synthetic numeric examples; none of the Phase 5M files matched.
  Neither the checks nor the old fixtures were modified.
- Browser 8/8, none skipped: reminder templates and custom creation,
  CRUD, snooze, completion, disable/enable, overdue processing, concurrent
  claims, notification read/delete, ownership, protected endpoints, admin,
  real model invocation, Custom and Career Assessment, retry, history and PDF.

## GitHub

Implementation: [6da16e8fed2438d6af14106f90663e8713784043](https://github.com/Iskandar155/EduPath/commit/6da16e8fed2438d6af14106f90663e8713784043) on main.
The following documentation commit records the results.
