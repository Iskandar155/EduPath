EDUPATH COURSE ACADEMIC-PREPARATION DESIGN
========================================
Date: 2026-12-05 (Asia/Kuala_Lumpur)
Status: DESIGN ONLY / NOT IMPLEMENTED / NOT TRAINED / NOT ACTIVATED

Read design-report.txt first. It documents the inspected live code, the shared
engine proposal, research target, fallback, integration points and approval gates.
proposed-ml-contract.schema.json describes a proposed student-course input and
preparation output; it is not imported by the application and contains no labels
or student examples. acceptance-plan.txt specifies future tests, not passed tests.
verification.json records the checks actually performed for this design task.

No production source, database, Prisma schema, research dataset, model artifact,
assessment, programme record or saved recommendation is changed by this package.
There is no training, migration, seed, export or model-serving command to run.
The current roadmap continues to work exactly as before.

This proposal changes the ML question from "Which field?" to "What academic
preparation does this student currently show for this specific course?".
Career interest or manual choice selects the field outside the preparation model.
Neither an interest score nor a preparation category is admission probability.

Open decisions before implementation:
1. Confirm the target-course level and student-facing course-selection interaction.
   Recommended initial scope: degree destinations, with post-SPM routes afterwards.
   A diploma destination must be an explicit level choice, not silently substituted.
2. Approve a course-specific academic relevance manifest and missing-data policy.
3. Calibrate a new preparation rubric with real reviewers; the existing field
   labelling rubric and its export gates cannot simply be reused as readiness labels.
4. Approve staged fallback implementation separately from any later model training
   or activation. No approval is implied by this report.
