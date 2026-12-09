EDUPATH BUSINESS AI DRAFT SUGGESTIONS - RESEARCH ONLY

DELIVERED
draft-v1/ai-suggestions.json contains 36 separate AI_ASSISTED_DRAFT /
NOT_RESEARCHER_ADOPTED suggestions. Each has a suggested label, academic strengths,
preparation needs, uncertainty and rationale. Researcher reference and review
timestamp remain null; acknowledgement is false. No model was trained.

Source: actual UI checkpoint step-0003 in session-de585cf6-7767-49f8-a7e9-de6a22518301.
All three profiles were already adopted by the actual researcher. The source's
36 decision records were NOT_REVIEWED. Its profiles, assumptions, identities,
adoption declarations, hashes, students and pair records remain unchanged.
The exact source path and canonical bundle hash are recorded in the suggestion
file. Generation time is an AI generation timestamp, NOT a human review date.

Draft counts: STRONG_FOUNDATION 7; DEVELOPING_FOUNDATION 17;
PREPARATION_PRIORITY 6; DEFERRED 6. Counts are descriptive, not quotas.
All three pairs for students 010 (missing Mathematics) and 012 (missing English)
are deferred. Student 011's missing Science remains null and is disclosed;
Science is NOT_EMPHASISED in these adopted profiles, so deferral is optional.

HOW THE DRAFTS WERE PREPARED
authored.mjs contains one-off AI-authored case discussions based on the actual
five recorded grades, adopted CENTRAL/SUPPORTING/NOT_EMPHASISED assumptions and
research-preparation-rubric-v1. There is no weighted score, automatic grade cutoff,
trained model prediction, admission assessment or forced course ranking.
Finance uses the adopted Mathematics-central profile; Marketing the language-
central profile; Operations the Mathematics/English-central profile. These are
research assumptions, not official curriculum or admission facts. Programme IDs,
names and university names only identify the records, never determine suitability.

For example, student 001 has strong Mathematics but C/C+ languages: the drafts
discuss both sources and suggest DEVELOPING for all three, not forced different
labels. Student 003 has A+/A languages and Mathematics C: the Marketing draft is
STRONG while the Mathematics-central drafts are DEVELOPING. These are reviewable
AI judgements, not validated educational truth or proof of a useful classifier.

build.mjs binds these authored discussions to exact inspected evidence and
adoption hashes. It refuses unfamiliar grade/emphasis patterns instead of
guessing a new label. It is NOT a general labelling engine. Changing assumptions
requires fresh substantive review, not merely recalculating hashes.

START - WINDOWS CMD (no npm installation or production build needed)
cd /d C:\laragon\www\EduPath
node machine_learning\course_profile_review_ui\server.mjs --port 4183 --source "machine_learning\course_profile_review_ui\local-revisions\sessions\session-de585cf6-7767-49f8-a7e9-de6a22518301\step-0003-488e1c34-01e4-4cda-b735-c22b8fc0ee86" --suggestions "machine_learning\course_profile_ai_drafts_v1\draft-v1\ai-suggestions.json"
Open http://127.0.0.1:4183 and select AI Draft Suggestions.
Keep the terminal open. Ctrl+C stops this research server only. If already
running, open the existing URL rather than starting a duplicate server.

REVIEW
1. Enter YOUR actual pseudonymous researcher reference. Nothing is prefilled.
2. Compare all 36 rows: raw grades, exact course, label, explanation and outcome.
   Expand a row's notes; scroll the table horizontally on smaller screens.
3. Choose Review draft to open that pair. Inspect the adopted rationales,
   unknown information and original rubric. The form is explicitly AI-prefilled,
   not a saved researcher decision. Original manual Pair reviews remain available.
4. Edit the label and all explanation fields as appropriate. Tick the explicit
   individual review acknowledgement and click Accept Individual Suggestion.
   The existing Phase 4D.2 validator must pass BEFORE the decision is saved.
   Missing supporting/central grades cannot receive a non-deferred target.
5. Alternatively record your reason, tick the rejection acknowledgement and
   Reject Individual Suggestion. Rejection does not fill OR erase any saved
   pair decision. This includes a previously accepted decision: replace such a
   decision explicitly via manual review if desired. Earlier checkpoints survive.
6. Every action writes a NEW checkpoint. There is no bulk-adopt action.
7. Validate & export can create a new DRAFT revision while work is incomplete.
   REVIEWED export requires the existing profile/pair completeness checks;
   a rejected AI suggestion alone is not a completed pair review.

PROVENANCE / RESUME
An accepted AI draft remains unchanged in ai-draft-suggestions.json. The actual
researcher's edited judgement goes into the normal pair decision only after
explicit submission, with the original RESEARCHER_PROVISIONAL contract, current
server timestamp and evidence hash. Its rationale explicitly identifies the
AI-assisted origin. It must not be reported as independent blind human review.
ai-draft-review.json separately records acceptance/rejection, actual declared
researcher reference, timestamp, draft/evidence hash and whether content changed.
All checkpoints and exports in this mode contain the four original workflow
JSON files PLUS these two provenance sidecars. Keep all six files together.

After stopping, resume YOUR latest checkpoint/export, not the initial source:
node machine_learning\course_profile_review_ui\server.mjs --port 4183 --source "FULL_PATH_TO_YOUR_LATEST_CHECKPOINT_OR_EXPORT"
Sidecar suggestions and action history load automatically when present.
Profile/evidence/adoption changes mark affected drafts STALE and block acceptance.
Stale browser revisions and duplicate concurrent submissions are rejected.
Manual changes to a previously accepted decision are shown as DECISION_CHANGED.
Hashes detect mismatches, not educational truth or authenticity of a person.

OPTIONAL REPRODUCTION - NEVER OVERWRITE EXISTING DRAFTS
node machine_learning\course_profile_ai_drafts_v1\build.mjs "machine_learning\course_profile_ai_drafts_v1\draft-new" "FULL_PATH_TO_INSPECTED_ADOPTED_CHECKPOINT"
The output folder must not exist. This only rebinds the supplied one-off
discussions; new evidence requires new AI authoring and human review. The v1
set ID identifies these authored discussions, not a new independently generated
review. Runtime UI never executes this builder or generates new labels.

TESTS - WINDOWS CMD
node --test machine_learning/course_profile_ai_drafts_v1/test_drafts.mjs machine_learning/course_profile_review_ui/test_review.mjs machine_learning/course_profile_pilot_v1/test_workflow.mjs machine_learning/course_profile_design_v1/test_design.mjs
set "EDUPATH_PLAYWRIGHT_MODULE=C:\Program Files\WindowsApps\OpenAI.CodexPrimaryRuntime.v26-1123-915-0_26.1123.915.0_x64__3k8sg7r9htsxt\dependencies\node\node_modules\playwright"
node --test machine_learning/course_profile_ai_drafts_v1/browser.test.mjs machine_learning/course_profile_review_ui/browser.test.mjs
Browser tests use the existing bundled Playwright and Edge. All test adoptions
and labels are explicitly TEST-only in OS temporary folders, never real reviews.
Results on 2026-12-09 (Asia/Kuala_Lumpur): 55 service/data/regression tests and
2 real-browser tests passed. Widths 390/768/1440 had no page overflow or JS errors.
Desktop and mobile screenshots were visually inspected. An initial browser-test
cleanup hang was corrected by closing the browser before the server; both tests
then passed together. See test-results.json. No production frontend build was
needed: only the separate static research UI changed.

LIMITATIONS
AI suggestions can anchor the researcher's decisions. Edit/reject them freely;
adoption does not confer expert validation, consent or institutional approval.
Small synthetic data and manually adopted research assumptions cannot establish
real-world suitability, admission eligibility or predictive accuracy.
No training export, retraining, ML activation, MySQL/Prisma changes, production
UI changes or saved-roadmap modifications are included. Prior artifacts survive.
Keep this tool on loopback; do not proxy it to students or external networks.
