# EduPath Phase 5M.1 — Student reminders and notification center

## Using the feature

Sign in as a student. Open the bell to inspect the five most recent messages, read or
delete one, mark all read, or open the full inbox. Escape restores focus to the bell.
The message body links to the relevant student page or the personal reminder.
My Reminders distinguishes system suggestions, predefined templates and custom tasks.
System suggestions can be completed or snoozed by 15 minutes, not edited, disabled or
deleted. A suggestion's timestamp is a delivery time, **not** a missed school deadline.
All five editable templates and personal scheduling still use Malaysia time.

## Signals and deduplication

- No completed current 15-question assessment → Career Assessment. A draft or
  historical questionnaire alone does not count. Starting another draft does not
  invalidate a completed assessment.
- Fewer than three valid distinct Form 3 subject results → Academic Results.
  This follows the existing dashboard academic milestone. There is no additional
  required academic profile form. Optional personal details and the five-subject
  model feature set are not prerequisites. F is recorded evidence, not a missing grade.
- Current completed assessment and no recorded generation or saved roadmap →
  Generate Your Education Roadmap. The key includes the attempt. Successful custom
  and assessment generation count even before Save; failed requests, previews,
  assessment-only recommendations and opening history do not.
- A change in subject codes or grades compared to the latest roadmap → Review
  Your Updated Roadmap. A no-op save does not count. Unusable or ambiguous grade
  evidence cannot establish a change. Regeneration refreshes the baseline.
- No reliable last-reviewed timestamp exists. Review Education Roadmap stays a
  student-scheduled template only. No admission dates are derived.

Server-side student activity hooks reconcile after assessment submission, academic
changes, generation and saves. Authenticated reminder reads catch up on return.
The server serializes reconciliation on the student's User row, using the same
lock order as course saves. During one condition episode the key stays fixed,
including after manual completion or snooze. An event change or a genuinely new
episode gets a new key. Resolved rows are completed and their existing unread
messages marked read, not removed. System identity and destinations are server-
controlled; the client cannot submit an owner, trigger, redirect or completion time.

The Phase 5M worker still processes due reminders at startup and every 30 seconds,
including when the browser is closed. The transactional notifiedAt claim and unique
notification per reminder prevent duplicate delivery. An explicit snooze reschedules
that reminder under the existing Phase 5M semantics. Actions and inbox queries use
the authenticated student ID. Deleting a message does not delete or re-arm its task.

## Storage and rollout

Migration `20261220000000_system_reminders` only adds nullable columns and one
unique index. Reminder.systemKey is unique per user when present. Reminder.templateKey
records the chosen preset at creation even if its text/category is edited. Old personal
reminders without provenance appear as Custom; the system does not infer origin from
their text. User.reminderState stores the current event keys, sequence, roadmap
version, saved ID and a digest of sorted subject/grade pairs, not a copy of the
roadmap. No new tables, edits to academic results, or rewrites of recommendation
history. The private state and key hashes are not returned in the student inbox.

For an existing configured checkout, stop the API before regenerating Prisma on
Windows. Inspect pending migrations before deploying (only the additive migration
above should be pending on a Phase 5M database).

```cmd
cd /d C:\laragon\www\EduPath
npx prisma migrate status
npx prisma generate
npx prisma migrate deploy
npm run dev
```

## Delivery and limitations

The bell and list refresh every 30 seconds while visible, on focus/return, connection
recovery and relevant successful actions. The first successful poll establishes a
baseline rather than replaying old alerts. New unread items queue oldest-first for
about six seconds each. A per-user IndexedDB cursor coordinates tabs on one origin;
it stores no message text. Closing a toast is independent of marking it read.
The inbox is authoritative. Popups are best effort: only the latest 20 messages
are polled for toast delivery; blocked browser storage suppresses toasts, not inbox
messages. Other browsers/devices do not share the cursor. Temporary fetch failures
keep the last inbox and allow retry. No desktop push, email or SMS.

Unsaved generation before this migration cannot be reconstructed. An unavailable
activity hook does not fail an otherwise successful academic change or generation:
persisted changes reconcile on the next refresh, but a missed unsaved generation
must be generated again or saved. No recurring catch-up is inferred for older
unrecognized snapshots.

## Validation

For browser tests, follow [the Phase 5M isolated setup](../phase5m/README.md)
with both **disposable** schemas migrated as above. Confirm the API is pointed at
the isolated database and the independent demo marker is configured. Do not run
write tests on the normal application database.

```cmd
node --test --test-concurrency=3 tests/node/*.test.js
for /f "delims=" %f in ('rg --files machine_learning -g "test*.py"') do @machine_learning\.venv\Scripts\python.exe "%f"
node --test --test-concurrency=1 tests/browser/*.test.js
node scripts/check-roadmap-dialog.mjs
npm run build
node scripts/audit-public-stage.mjs
```

- Prisma validation, client generation, migration on both disposable schemas,
  local deploy of the one pending additive migration and empty schema diff passed.
  No reset or seed. Isolated npm run dev started UI, API and trusted local model.
- Node: 384/384, including scheduler input and milestone cases. Vite test
  servers reported shared HMR port 24678 contention without test failures.
  Python: 158/158 across 11 files. No ML changes.
- An additional worker-only test on isolated MySQL observed one unread alert
  17.236 seconds after due, without browser or API calls for that student.
- Production build passed with Vite's chunk-size advisory. Public staging audit
  passed. The optional local-identity scan separately matched a sequential numeric
  test value in seven unchanged legacy test files already on origin/main. No
  Phase 5M.1 file matched. No credentials, private fixtures or ML assets included.
- Browser: all eight existing suites passed with no skips. Both reminder suites
  were run together again, including the new system lifecycle test (nine distinct
  tests overall). Checks included all presets, custom CRUD, snooze, concurrent
  reads/workers, permissions, grade changes, unsaved generation, manual completion,
  BM and English, API recovery, two tabs, dismissal, read state, refresh, Escape,
  outside click and panel bounds at 1440/768/390/360 px. Isolated roadmap save,
  retry, history, PDF and ownership passed, as did the separate read-only roadmap
  dialog script and actual model integration.

Implementation: [96a90a40ecc3ddf424de5e17d516100a24dc361a](https://github.com/Iskandar155/EduPath/commit/96a90a40ecc3ddf424de5e17d516100a24dc361a)
on main, following Phase 5M. This report is committed separately to reference the implementation.
