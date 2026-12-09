EDUPATH LOCAL RESEARCH REVIEW INTERFACE
Separate tool for the existing Phase 4D.2 Business research worksheet.
No application routes, Prisma, MySQL, student records, model training or activation.

AI DRAFT EXTENSION
For the separate 36 AI-assisted suggestions and adopted checkpoint startup command,
see ../course_profile_ai_drafts_v1/README.txt. Optional --suggestions FILE enables
the AI Draft Suggestions table and explicit individual accept/edit/reject actions.
No bulk adoption or automatic attestation. AI-assisted checkpoints/exports include
two additional provenance sidecars (six files total), automatically loaded on
resume. Original manual review behaviour and original dataset remain unchanged.
Previous RESULTS below describe the initial manual tool; current extension test
results are documented separately in the AI draft folder.

START - WINDOWS CMD
cd /d C:\laragon\www\EduPath
node machine_learning\course_profile_review_ui\server.mjs
Open http://127.0.0.1:4182 in your browser. Keep the terminal running.
Do not use npm run dev, Laragon, the student login, or edupath.test for this tool.
No additional npm installation or frontend build is needed. Node serves the UI.
Stop with Ctrl+C. If 4182 is already used, select another local port:
node machine_learning\course_profile_review_ui\server.mjs --port 4183
Then open the exact URL printed. No process is killed to free a port.

SOURCE / STORAGE
Default source: machine_learning/course_profile_pilot_v1/business-v1 (READ ONLY).
Every accepted action creates a NEW four-file JSON checkpoint below:
machine_learning/course_profile_review_ui/local-revisions/sessions/
Explicit exports create NEW named folders below:
machine_learning/course_profile_review_ui/local-revisions/exports/
The whole local-revisions folder is gitignored. Test judgements use OS temporary
TEST folders, not the default storage or supplied Business dataset.
No command overwrites an old checkpoint/export or the original dataset.

Optional explicit source/storage (must be local paths you control):
node machine_learning\course_profile_review_ui\server.mjs --source "C:\Research\EduPath\review-business-01" --storage "C:\Research\EduPath\local-revisions"
The source must contain valid Phase 4D.2 manifest.json, course-profiles.json,
synthetic-students.json and pair-worksheet.json. Stale/invalid files are rejected
at startup using the original validator. No repair or fake adoption is performed.

1. REVIEW COURSE PROFILES
Select Finance BA272 / 167:1822, Marketing BA270 /165:1812 or Operations BA274 /
169:1836. Recorded identities, campus and session are read-only. Inspect all
five subject emphasis values; expand subject details to read/edit rationale,
assumption claim, basis and limitations. Offering-scope assumptions are editable
in a separate expandable section. Official unknown information stays visible.
Click Save profile changes after making edits. Emphasis is a research hypothesis,
NOT an admission grade, verified curriculum rule or automatic training label.
Update the assumption wording to match any changed emphasis; semantic truth is
the researcher's responsibility, not something a hash can establish.

Saving CHANGED profile content:
- increments that profile revision;
- resets its adoption and all dependent pair reviews in the new checkpoint;
- recomputes dependent features/evidence hashes using the existing makePair;
- preserves other course reviews, student grouping and prior checkpoint files.
The UI asks confirmation if completed reviews/adoption will be reset. Saving
identical content is a no-op. The API also requires invalidation acknowledgement.

2. EXPLICITLY ADOPT
Enter your actual pseudonymous researcher reference in the top field. It must
start with a capital letter, use uppercase letters/digits/hyphens/underscores,
and contain 3-40 characters. Do not use student names, IC, phone or email.
Enter your own adoption rationale and tick the explicit acknowledgement.
Click Adopt Profile. Unsaved profile edits must be saved first.
Only this explicit action records a server UTC adoption timestamp and the
current profile-content hash. Empty/invalid attestations do not change progress.
No invented reviewer, supervisor, expert approval or preselected adoption exists.

3. REVIEW PAIRS
Select any of the 36 synthetic student-course pairs. The page shows exact course
and offering, raw Form 3 grades (Missing is not F), course academic emphasis,
profile rationales, assumptions, unknowns, missing evidence, grouping and hashes.
The compact rubric and expandable original RUBRIC.txt remain available.
Pair submission stays disabled until its course profile is adopted.
Choose a label yourself; the default is blank, including when revisiting a
previously reviewed pair. Actual previous decisions are shown separately.
Add strengths, preparation needs and uncertainty (one note per line), plus your
own rationale. For a non-deferred label at least one evidence note is required.
Tick the explicit submission acknowledgement and click Submit Review.

STRONG_FOUNDATION / DEVELOPING_FOUNDATION / PREPARATION_PRIORITY are provisional
research judgements. They are not admission probabilities or course rejections.
DEFERRED records a real review disposition but leaves targetLabel null. Missing
supporting/central grades require deferral under the current contract. The server
does not automatically choose DEFERRED or any label for you.

Every submission calls the original validateBundle BEFORE success is displayed.
The server generates timestamps/hashes; clients cannot supply fake timestamp,
grade, student-group, course identity or provenance fields in a review request.
Concurrent/stale pages get a conflict instead of overwriting newer evidence.
Click Reload saved state after a conflict. Unsaved typing is not submitted.
Old decisions remain in earlier checkpoints if you explicitly submit a replacement.

4. PROGRESS / EXPORT
The top indicators show adopted profiles, completed pairs, labelled and deferred
counts. Deferred reviews count as completed reviews, not training labels.
Validate & export shows outstanding blockers from the original validator.
Draft export is allowed for a structurally valid incomplete workspace and is
clearly called DRAFT. Reviewed export requires complete adopted profiles and
pair dispositions plus at least one non-deferred label (the existing preflight).
An all-deferred dataset can still be exported as a draft, never called training-ready.
Choose a NEW name starting review-, then Export New Revision. Output paths are
restricted to the configured export root; traversal and existing names reject.
The export contains the four standard workflow files, with exact provenance,
timestamps, evidence hashes and grouping. It is a reviewed WORKSHEET, not an ML
training matrix. No model is trained even after all reviews are complete.

Validate an exported revision with the original CLI:
node machine_learning\course_profile_pilot_v1\workflow.mjs validate "FULL_EXPORTED_FOLDER_PATH"
node machine_learning\course_profile_pilot_v1\workflow.mjs validate "FULL_EXPORTED_FOLDER_PATH" --training-ready

RESUME / AVOID LOSING WORK
Each successful save/adoption/submission displays a full saved checkpoint path
at the bottom of the UI. Copy that path or make a named Draft export before
stopping. Submitted work is already on disk; unsaved typing is not stored.
To resume after restarting, pass that checkpoint/export folder explicitly:
node machine_learning\course_profile_review_ui\server.mjs --source "FULL_CHECKPOINT_OR_EXPORT_PATH"
Starting without --source deliberately reopens the original blank dataset. It
does not delete previous sessions or silently choose an old research revision.
All new actions after resuming still write a separate new session directory.

LOCAL SAFETY / LIMITATIONS
- Fixed bind 127.0.0.1 only; no --host or network binding option.
- Exact Host check, same-origin checks and per-process mutation token; no CORS.
- No external assets/analytics, no browser localStorage, no production API calls.
- CSP blocks framing/external scripts; values are escaped before HTML rendering.
- Strict action fields and original dataset validation; no arbitrary file API.
- Tokens and localhost are browser-origin safeguards, NOT authenticated human
  identities. Anyone trusted with this computer can use the tool. Do not proxy
  or port-forward it, or use it for real student collection on a shared machine.
- Researcher identity/rationale remain declarations, not independent verification.
- A partial directory could remain after a disk failure; it is never reported as
  a saved checkpoint. Original/source data remain untouched. Investigate failed
  writes before manually using any incomplete directory.
- No source file is modified. Back up local-revisions if the reviews matter.
- No UI/page changes were made in the actual EduPath student/admin application.

FILES
service.mjs: transactional in-memory candidate validation + append-only checkpoints.
server.mjs: loopback-only local routes/static serving and origin/token safeguards.
public/index.html, app.js, styles.css: responsive accessible review forms/progress.
test_review.mjs: service, persistence, security and export tests.
browser.test.mjs: real browser adoption/review/export/mobile/keyboard flow.
Original Phase 4D.2 data.mjs, workflow.mjs and validation.mjs are reused unchanged.

WINDOWS CMD TESTS
node --test machine_learning/course_profile_review_ui/test_review.mjs machine_learning/course_profile_pilot_v1/test_workflow.mjs machine_learning/course_profile_design_v1/test_design.mjs
set "EDUPATH_PLAYWRIGHT_MODULE=C:\Program Files\WindowsApps\OpenAI.CodexPrimaryRuntime.v26-1123-915-0_26.1123.915.0_x64__3k8sg7r9htsxt\dependencies\node\node_modules\playwright"
node --test machine_learning/course_profile_review_ui/browser.test.mjs
Browser tests require the existing bundled Playwright and Microsoft Edge; server
operation itself has no external dependencies. Production frontend build is not
needed because this tool has its own static UI and production files did not change.

RESULTS
44 service/workflow/design tests passed; 1 end-to-end browser test passed.
Desktop/mobile screenshots were inspected; widths390/768/1440 had no horizontal
overflow and browser reported no JavaScript runtime errors. See test-results.json.
All completed test judgements were explicitly TEST-ONLY in temporary folders.
The supplied 3 profiles and 36 pairs remain unadopted/unlabelled for YOU to review.
