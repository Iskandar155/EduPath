# Historical Python preservation check

## Historical versus current source

The 5 December 2026 run compared protected_files() before and after execution
to prove it did not change its inputs, prior models or production application.
The old test_experiment.py:41 also compared every current file to that day's
bytes. That incorrectly treated later development as a training side effect.
For example, src/adminPresentation.js matches the recorded digest at 88f29f5^;
the Phase 5B change in 88f29f5 legitimately changed it. At Phase 5I, 21 of
146 application/configuration paths differed. This was not a failed model hash.

For the original run02 the local test now checks:

* COMPLETE.json -> manifest.json, and the manifest against its immutable blob
  at 8e81614716d601edad177692f5360762809cc384 (first publication, 10 December).
  The recorded before/after maps must still be identical for all 230 paths.
* All 146 application/configuration blobs at that commit, read without checkout.
  139 match exactly. Seven already differed by first publication: src/App.jsx,
  src/CareerAssessment.jsx, src/EducationRoadmap.jsx, src/HistoricalEducationRoadmap.jsx,
  server/academicResults.js, server/index.js and server/roadmapReport.js.
  For these seven, only the matching before/after digests in the published
  manifest survive; the original bytes cannot be independently reconstructed
  from Git. The exact discrepancy set is asserted, not a directory exemption.
  Missing Git history or unexpected differences fail the check.
* All 84 prior ML/workflow files against their recorded hashes on disk, the
  three original experiment scripts, and all 22 run outputs before joblib load.
  The source CSV, policy and individual model checks remain in place. A
  negative control flips a byte in temporary copies of a prior model and a
  run02 model. Both copies must be rejected; neither is deserialized.
* A separate live protected_files() comparison before and after this test
  class. This detects changes during testing, not authorship or approval of
  edits already present before the tests. Do not edit protected files during
  the run. A new EDUPATH_EXPERIMENT_RUN still checks its own protected hashes
  against local files, not against the historical publication.

Use the local environment with the original private workspace evidence and
Git history including the first commit. No historical expected hashes, run
outputs or training code were regenerated. The archived test-results.json is
the historical result, not a record of the current regression suite.


## Why the five-field regression also checks Git

The later five-field input manifest includes the earlier test harness among
its preserved files. Its recorded SHA-256 for the original test script matches
the first published Git blob, so only that exact test-source path is verified
against Git. All other entries, including the original experiment README,
training scripts, datasets and models, are still checked on disk. The harness
is not an input to catalogue-tree-v2 inference. No manifest was updated.

## Local verification (Windows CMD)

From the repository root, with the original private research prerequisites:

```cmd
git cat-file -t 8e81614716d601edad177692f5360762809cc384
machine_learning\.venv\Scripts\python.exe machine_learning\experimental_academic_interest\test_experiment.py
machine_learning\.venv\Scripts\python.exe machine_learning\five_field_experiment_v1\test_expanded.py
for /f "delims=" %f in ('rg --files machine_learning -g "test*.py"') do @machine_learning\.venv\Scripts\python.exe "%f"
node --test --test-concurrency=3 tests/node/*.test.js
node scripts\check-final-catalogue.mjs
npm run build
```

The last integration check reads only catalogue data and uses synthetic
student inputs in memory. It requires the trusted local model files.
See [public repository limitations](PUBLIC-REPOSITORY.txt). If the Git
object is missing, use a checkout with full history rather than updating
the expected digests. Historical synthetic evaluation is not evidence of
real student outcomes.
