PHASE 4D.1 - IMPLEMENTABLE FYP DESIGN, NOT A TRAINING RUN

Start with design-report.txt. Coverage-and-examples.txt shows real programme
identities and explicitly hypothetical grade/course contrasts. No predictions
are fabricated and no new course mappings have been adopted.

DELIVERABLES
- design-report.txt: schema, preparation, feature/label design, minimal next step.
- coverage-and-examples.txt: field feasibility and conditional comparison cases.
- proposal-v1/course-profile.schema.json: proposed JSON Schema (2020-12).
- proposal-v1/taxonomy.json: 16 shared research topics, BM and English.
- proposal-v1/course-profile-templates.json: 120 unknown programme profiles,
  preserving 232 offering identities from the read-only Phase 4D snapshot.
- proposal-v1/pilot-candidates.json: 14 real curation candidates. NAME leads only;
  no invented academic emphasis, targets, author IDs or curriculum confirmation.
- proposal-v1/coverage-feasibility.json: per-field/level factual inventory counts.
- proposal-v1/manifest.json: source hashes, frozen inventory basis and design scope.
- pair-review-template.json: separate blank researcher-provisional labelling form.
- design.mjs/build_design.mjs/test_design.mjs: local artifact generation/checks.

NO PRODUCTION CHANGES
All additions are inside this folder. Original snapshots, model artifacts,
training scripts, MySQL, Prisma, production UI, flags and saved roadmaps are
untouched. No model was trained, activated or invoked. No new dependencies.
No reviewed training dataset or production-ready feature registry was exported.

PRACTICAL NEXT STEP (NOT EXECUTED)
1. The actual researcher curates three Business profiles: Finance, Marketing,
   Operations. They may adopt transparent research assumptions without falsely
   requiring or claiming expert validation. Do not silently adopt the AI examples.
2. Prepare twelve synthetic academic patterns and thirty-six blank pair reviews.
3. Researcher makes separate, recorded provisional judgements; keep uncertainties
   deferred. Course features are not automatically labels.
4. Expand toward fourteen courses / thirty synthetic profiles (about 420 pairs),
   including legitimate ties and incomplete evidence. This is a modest FYP
   experiment, not a validated educational model or a target coverage guarantee.
5. Only in a subsequent authorised phase, implement and train the new pair-based
   DecisionTreeClassifier, use grouped evaluation and real-course counterfactuals.
6. Do not integrate before honest coverage, grade sensitivity and safety checks.

WINDOWS CMD
cd /d C:\laragon\www\EduPath
node --test machine_learning/course_profile_design_v1/test_design.mjs

Reproduce design files into a NEW directory (existing outputs never overwritten):
node machine_learning/course_profile_design_v1/build_design.mjs machine_learning/course_profile_design_v1/proposal-repeat-01

No MySQL service or Python/sklearn installation is required for these commands.
The builder reads the frozen Phase 4D catalogue, NOT the live database. A later
catalogue revision requires explicit snapshot refresh and identity rechecking.
Generated schema is a proposal, not an installed production validator. Tests
check inventory, identity, null preservation and research-only semantics. Full
JSON Schema validation should be added in the next implementation using the
chosen validator; jsonschema/Ajv were unavailable here, and none was installed.

TEST RESULTS
node --test machine_learning/course_profile_design_v1/test_design.mjs: 7 passed,
0 failed on 2026-12-08. Build_design generated 120 profiles / 232 offerings and
14 pilot candidates, and verified original source hashes remained unchanged.
No frontend build or application regression suite was run: production code did
not change. No model performance, new coverage or trained predictions are claimed.
The previous Phase 4D runtime coverage remains 3/120, not 14/120 or 120/120.
