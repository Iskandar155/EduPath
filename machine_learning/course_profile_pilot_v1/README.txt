EDUPATH PHASE 4D.2 - BUSINESS RESEARCH WORKSHEET
Status: 3 PROPOSED course profiles, 12 SYNTHETIC students, 36 UNREVIEWED pairs.
Zero researcher-adopted profiles; zero training labels; no model training.

READ FIRST
RUBRIC.txt: simple labelling guidance and AI-assisted discussion examples.
DATA_CONTRACT.txt: exact identities, features/context, provenance and expansion.

EDITABLE FILES IN business-v1/
course-profiles.json     Three profiles: Finance 167/1822, Marketing165/1812,
                        Operations169/1836. Recorded facts separated from
                        AI-proposed research assumptions and unknowns.
synthetic-students.json  Twelve new artificial profiles; all ten grades covered;
                        includes strong Mathematics/languages, mixed, weak and
                        three deliberately missing-grade examples.
pair-worksheet.json     Thirty-six student-course rows, derived features and
                        separate blank decisions. This IS the labelling worksheet.
manifest.json           Frozen catalogue hash, scope, planned rows and grade scale.

Original models, synthetic CSVs, database records and production code are untouched.
No new dependency, network call, Prisma import, export or training command exists.
This is separate from data_collection's genuine two-reviewer/approval workflow;
research-provisional labels do not pretend to satisfy its export requirements.

EXACT WINDOWS CMD COMMANDS (run from project root)
cd /d C:\laragon\www\EduPath
node machine_learning\course_profile_pilot_v1\workflow.mjs validate machine_learning\course_profile_pilot_v1\business-v1
node --test machine_learning/course_profile_pilot_v1/test_workflow.mjs

Check the intentional training block:
node machine_learning\course_profile_pilot_v1\workflow.mjs validate machine_learning\course_profile_pilot_v1\business-v1 --training-ready
Expected exit code 2 until actual adoption/reviews exist. Normal validate exits0
for a structurally valid blank worksheet. Invalid/inconsistent files exit1.
Review-ready never authorises automatic training and never exports a dataset.

CREATE YOUR OWN WORKING COPY
Keep business-v1 unchanged as the supplied draft. This command regenerates the
same default pilot into a NEW directory; it does not copy any prior reviews:
node machine_learning\course_profile_pilot_v1\workflow.mjs init machine_learning\course_profile_pilot_v1\my-review-01
The destination must not already exist. Do not delete an old workspace to rerun.

STEP A - REVIEW/EDIT PROFILES
notepad machine_learning\course_profile_pilot_v1\my-review-01\course-profiles.json
Read recordedFacts (do not change them). For each subject, consider emphasis and
rationale plus its matching assumptions entry. Edit both the claim/basis and
rationale consistently if changing emphasis. Keep RESEARCH_ASSUMPTION status;
do not convert a judgement to official university evidence. Do not put personal
student data or passwords into any text field. Use genuine non-identifying
researcher references for your own later adoption, not invented reviewers.

If you edited ANY profile content or synthetic grade, rebuild before labelling:
node machine_learning\course_profile_pilot_v1\workflow.mjs rebuild machine_learning\course_profile_pilot_v1\my-review-01 machine_learning\course_profile_pilot_v1\my-review-02
This intentionally makes a NEW revision, increments profile revisions, resets
ALL profile adoptions and pair reviews, and regenerates features. Source files
and old labels remain intact. It never silently carries a judgement to changed
evidence. Continue with my-review-02 in every following command if rebuilt.
For rejected/unfinished course assumptions, leave the profile PROPOSED and keep
the dataset blocked; do not manufacture an adoption just to pass validation.

STEP B - EXPLICITLY ADOPT THE PROFILES YOU ACTUALLY ACCEPT
node machine_learning\course_profile_pilot_v1\workflow.mjs hashes machine_learning\course_profile_pilot_v1\my-review-01
This prints current course and pair hashes, NOT an approval. In each course's
review object, after genuine consideration, enter:
 status: ADOPTED_RESEARCH_PROVISIONAL
 actualResearcherRef: your actual pseudonymous reference (uppercase letters,
   digits, hyphen/underscore; 3-40 characters, starts with a letter)
 adoptedAt: actual UTC timestamp YYYY-MM-DDTHH:mm:ss.sssZ
 rationale: your reason for accepting these experimental assumptions
 reviewedContentHash: matching printed course hash
No researcher reference or adoption is supplied on your behalf.
Use double-quoted JSON strings. For the current timestamp you can run:
node -e "console.log(new Date().toISOString())"
Do not use a guessed date. Profile-review fields do not change the content hash.

STEP C - LABEL PAIRS SEPARATELY
notepad machine_learning\course_profile_pilot_v1\my-review-01\pair-worksheet.json
Do not edit context, evidence, features or provenance. Read the course assumptions,
student grades and rubric, then fill ONLY decision for each genuinely reviewed row:
 status: LABELLED, or DEFERRED
 targetLabel: STRONG_FOUNDATION / DEVELOPING_FOUNDATION / PREPARATION_PRIORITY
   for LABELLED; JSON null for DEFERRED (never string "DEFERRED" as target)
 rationale: your actual grade/profile reasoning, including uncertainty
 academicStrengths / preparationNeeds / uncertainty: arrays of your short notes
 labelOrigin: RESEARCHER_PROVISIONAL
 actualResearcherRef: your actual reference
 reviewedAt: actual UTC timestamp
 rubricRevision: research-preparation-rubric-v1
 explicitlyAdopted: true only after your real decision
 reviewedEvidenceHash: matching printed pair hash from the hashes command
For LABELLED, at least one strength or preparation-need note is required. A
DEFERRED review still needs a real reason/author/date/adoption; it is not automatic.
Until ready, leave the entire decision object in its original NOT_REVIEWED state.
Do not invent an expert, supervisor, consent record or an independent review.

STEP D - VALIDATE
node machine_learning\course_profile_pilot_v1\workflow.mjs validate machine_learning\course_profile_pilot_v1\my-review-01
node machine_learning\course_profile_pilot_v1\workflow.mjs validate machine_learning\course_profile_pilot_v1\my-review-01 --training-ready
All profile adoptions and pair dispositions must be complete; some pairs can be
genuinely deferred with null targets. If evidence changes after review, use rebuild
into another NEW directory and review again. Hash checks reject stale decisions.
Keep all revisions; no command removes, updates or replaces an existing dataset.

STOP HERE
There is no training/export command in this phase. Later implementation must
check adopted labels, use only whitelisted feature dictionaries, keep academic
groups together, evaluate a genuine DecisionTreeClassifier and remain default-OFF.
Thirty-six examples alone are not a validated recommendation system.

VERIFIED TEST RESULTS
26 Phase 4D.2 tests plus 7 existing Phase 4D.1 design/preservation tests passed:
33 passed / 0 failed. See test-results.json for actual TAP output and preflight.
Checks include exact identities, all ten grades, missing evidence, invalid or
duplicate rows, assumptions, predictor exclusions, stale adoption, deferred
targets, label provenance, no-overwrite rebuild, and original model SHA256.
The real delivered files remain 3 PROPOSED profiles and 36 blank decisions.
Completed TEST-ONLY declarations exist only in isolated test fixtures (including
temporary test folders), never as actual researcher reviews in business-v1.
The CLI preflight exit code 2 was verified with a child process; some PowerShell
wrappers may display a generic nonzero shell code instead. The JSON report also
contains exitCode:2 and reviewReadyForFutureTraining:false.

Repeat both suites and save a NEW results file:
node machine_learning\course_profile_pilot_v1\verify.mjs machine_learning\course_profile_pilot_v1\test-results-repeat-01.json
The supplied report is not overwritten. No frontend build, browser tests or
production regression suite was run in this research-only phase. No model was
loaded, trained, activated or replaced; its file hash alone was checked.

LIMITATIONS
Automatic validation verifies declarations and consistency, not researcher identity,
semantic truth, educational validity or independent approval. Local JSON is editable;
hashes are freshness checks, not digital signatures. Existing course requirements
remain informational. No student grades are compared against SPM admission cutoffs.
Expansion needs proposed profiles and genuine provisional reviews for the other
11 candidates, not automatic features or labels copied from names/categories.
