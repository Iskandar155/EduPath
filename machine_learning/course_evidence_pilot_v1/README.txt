EDUPATH PHASE 4B - PILOT CURRICULUM EVIDENCE REVIEW
Evidence date: 8 December 2026 (Asia/Kuala_Lumpur)
DRAFT / PENDING HUMAN REVIEW - research only

DELIVERED
Five existing programmes, one per supported field, with five exact offering IDs.
Read review-2026-12-08/pilot-report.txt first. It includes selection rationale,
actual source URLs, physical/printed page locators, source status, limitations,
offering identity and the UTM award-name ambiguity. Sources were downloaded and
their actual contents inspected, not merely inferred from search snippets.

There are 60 subject rows (all 12 recorded catalogue subject types per course):
5 EVIDENCE_SUPPORTED_CANDIDATE and 55 INSUFFICIENT_EVIDENCE. These are proposal
evidence statuses, NOT readiness or relevance labels. All 60 relevance values
remain UNKNOWN pending genuine review. No conflicting subject bridge was
established. A separate unresolved UTM award/version ambiguity is recorded.

Candidate subject bridges:
- ICT: UTHM Diploma Teknologi Maklumat, 322/284: ASK/CS (conditional identity).
- Business: UiTM BA111, 64/1608, Segamat: Mathematics.
- Accounting: UiTM AC110, 40/639, Alor Gajah: Mathematics.
- Engineering: UTM Civil, 399/361: Mathematics and Science.
- Computing: UTM Software Engineering, 413/375: remains UNKNOWN; current
  module titles do not supply enough content for a direct Form 3 bridge.

The 5 core subjects MATH/SCI/BI/BM/HIST are considered for every programme.
No match is invented for English, BM or History. Additional subjects remain
UNKNOWN except the conditional ASK bridge; a catalogue label of CS is NOT proof
that an individual student took ASK. Missing ASK never means weak preparation.

FILES
pilot_definition.json: manually inspected, AI-assisted proposal specification.
build_pilot.py: standard-library builder; reads the immutable Phase 4A inventory
  and source captures; writes only a NEW output directory. No DB connection.
review-2026-12-08/proposed-mapping.json: separate proposed revision, NOT a
  replacement of course_evidence_v1/catalogue-2026-12-07/mapping.json.
review-2026-12-08/missing-evidence.json: all unresolved subject/identity gaps.
review-2026-12-08/review-worksheet.json: 60 review rows, two blank independent
  reviews and a separate blank resolution per row. No reviewer identities,
  approval or student labels have been generated.
review-form.txt: plain-text human worksheet for copying/printing per review.
review-2026-12-08/audit.json: exact counts and original-snapshot SHA256.
sources-2026-12-08/: 9 actual public-source captures (8 PDFs, 1 HTML), hashes,
  retrieval dates, final URLs and failed-attempt notes in capture.json.
inspection/: local PDF renderings used to check tables and scanned pages.
fetch_sources.py / retry_windows.ps1: public download capture and TLS retry.
inspect_pdf.py: optional physical page extraction/render helper.
test_pilot.py: offline identity/provenance/preservation and safety tests.
test-results.json: actual observed test runs and remaining limitations.

TEST RESULTS
14/14 pilot tests passed; 16/16 existing Phase 4A safety tests passed.
These tests verify identity, captured-source integrity, missing evidence,
draft-only status, no fabricated labels, blank independent reviews, output
non-overwrite and preservation. They do not validate educational relevance.
No frontend build was run: production/frontend files were not changed.

SOURCE LIMITATIONS
University PDFs/pages are official-host references, not institutional approval
of these mappings. Documents vary in age and scope. A URL upload folder date is
not an effective curriculum date. Campus/session applicability remains pending.
The three Form 3 DSKP copies identify KPM/BPK, April 2017. Their school host is
www.smksyp1.edu.my. They have NOT been independently compared to a current
Ministry master. Use their exact source URLs, not a claim of current approval.
UPSI's existing diploma was considered but not selected: the sources found in
this search did not provide the required module bridge. This is not exhaustive.
Original UTM Computer Science (Software Engineering) descriptions are not
silently treated as evidence for the current Software Engineering award.
Programme/offering IDs and official codes are preserved from the catalogue;
the curriculum PDFs do not all contain the UPU codes or exact offering IDs.
Reviewers must confirm the award/code crosswalk and campus/session applicability.
No minimum Form 3 grades, subject weights, admission rules or labels are derived.
Local captures are review evidence, not an asset licence or permission to
redistribute university documents. Do not publish the captured documents as
EduPath-owned material. Source copyright notices remain in the original files.

HUMAN REVIEW WORKFLOW
1. Copy review-worksheet.json into a NEW working revision. Never edit captures
   or the original UNKNOWN snapshot. Record an actual rubric revision.
2. Each of two independent reviewers opens both the university module and
   school curriculum source. Check the exact referenced section, document age,
   student subject meaning, programme award, campus and session applicability.
3. Record actual reviewer reference, date, evidence, rationale and uncertainty.
   A candidate overlap may be rejected or remain insufficient. Do not infer
   a student readiness label from a topic overlap or from a Form 3 grade alone.
4. A genuine coordinator records resolution and any real approval reference.
   Preserve disagreements. If sources conflict, use CONFLICTING_EVIDENCE and
   document both sides; do not choose a convenient side automatically.
5. Only after genuine mapping review, curriculum authentication and required
   approvals, create a separately versioned Phase 4A-compatible evidence record.
   This pilot intentionally contains no approval mechanism, training exporter,
   student-course labels, training code, ML activation or production integration.

EXACT WINDOWS CMD COMMANDS (run at repository root)
cd /d C:\laragon\www\EduPath

Run offline pilot tests (no extra packages):
machine_learning\.venv\Scripts\python.exe -X utf8 -m unittest discover -s machine_learning\course_evidence_pilot_v1 -p test_pilot.py -v

Run existing Phase 4A safety regression tests:
machine_learning\.venv\Scripts\python.exe -X utf8 -m unittest discover -s machine_learning\course_evidence_v1 -p test_prepare.py -v

Rebuild into a NEW directory; the command refuses overwrite:
machine_learning\.venv\Scripts\python.exe -X utf8 machine_learning\course_evidence_pilot_v1\build_pilot.py --out machine_learning\course_evidence_pilot_v1\review-local-01

Optional fresh public-source capture (does not replace the reviewed evidence):
machine_learning\.venv\Scripts\python.exe -X utf8 machine_learning\course_evidence_pilot_v1\fetch_sources.py --out machine_learning\course_evidence_pilot_v1\sources-local-01
pwsh -NoProfile -File machine_learning\course_evidence_pilot_v1\retry_windows.ps1 -CaptureDirectory machine_learning\course_evidence_pilot_v1\sources-local-01

The Windows retry uses default certificate verification; no TLS verification is
disabled. Initial Python TLS failures for 3 UiTM files are preserved in the log.
Fresh documents require a NEW proposal revision and human review, not an
automatic change to the frozen source directory referenced by build_pilot.py.

Optional PDF inspection needs pypdf/pypdfium2, already available in this local
Codex bundled Python; core builder/tests do not require these packages:
"C:\Program Files\WindowsApps\OpenAI.CodexPrimaryRuntime.v26-1123-915-0_26.1123.915.0_x64__3k8sg7r9htsxt\dependencies\python\python.exe" -X utf8 machine_learning\course_evidence_pilot_v1\inspect_pdf.py machine_learning\course_evidence_pilot_v1\sources-2026-12-08\uitm-mat112.pdf 1

PRESERVATION
No production frontend/backend edits; no MySQL access, schema changes, seeds,
student records, saved roadmaps or scoring changes. No training or data export.
Existing Phase 4A UNKNOWN mappings remain byte-preserved. Tests also compare
production/prior-research file hashes around the builder's execution.
