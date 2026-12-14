EduPath | Phase 5F | 14 December 2026
======================================

Decision: extend by 16 named programmes and 34 exact offerings, not the whole
catalogue. Catalogue eligibility is unchanged. Conditional ML coverage, not a
claim of admission eligibility, curriculum mastery or actual student outcomes.

                           programmes       exact offerings     pool (P/O)
Diploma                       6 -> 16           14 -> 36            32 / 91
Matriculation                 0 ->  0            0 ->  0             4 / 4
Foundation                    0 ->  0            0 ->  0             1 / 1
Bachelor                     14 -> 20           14 -> 26           111 / 174
Total                        20 -> 36           28 -> 62           148 / 270
General qualification routes including STPM are not named predictions.

Field                 Diploma P/O    Bachelor P/O    Total P / available P
Computing                1 / 1          3 / 3             4 / 23
ICT                      0 / 0          2 / 2             2 / 6
Business Studies         7 / 17         7 / 13           14 / 42
Accounting               2 / 11         2 / 2             4 / 7
Engineering              6 / 7          6 / 6            12 / 70

Exact offering register (programmeId:offeringId; ranges inclusive)
-----------------------------------------------------------------
New UiTM diplomas:
  AC120 41:1558-1559     AT113 60:1598          BA114 65:1614
  BA117 66:1615-1616     BA119 67:1617-1624     CS110 79:1648
  EE112 87:1672-1673     EM110 89:1678          IC110 104:1703-1704
  IC120 105:1705-1706
New UiTM degrees:
  BA273 168:1832-1835    BA275 170:1839         BA276 171:1840-1843
  BA277 172:1844
New UTM degrees:
  UT6525001 407:369 (Aeronautical)    UT6522001 412:374 (Nuclear)
Retained:
  40:619,633-640   64:1608   115:1729   165:1812   167:1822   169:1836
  187:1873   319:281   320:282   321:283   324:286   363:325   399:361
  400:362   404:366   406:368   413:375   414:376   417:379   449:411

Evidence review
---------------
machine_learning/catalogue_tree_v2/inventory.json lists every named programme
and exact candidate site with field, prior evidence, current status and review
reason. Of the 128 previously uncovered programmes (207 sites), 3/23 existing
leads (AT113, IC110, IC120), 13/104 with no prior reviewed curriculum, and
0/1 ASK cases acquired exact profiles. Only #322 of these 207 had any saved
offering description/structure in the read-only check; its description did not
identify the school subject. All 128 were screened against catalogue evidence.
Targeted external searches and module checks, not a comprehensive new manual
review of every institution's syllabi. Absence here does not mean no curriculum
exists. No downloaded documents, private checkpoints or student inputs included.

See evidence.json for topic definitions, document URLs, sections and SHA-256
of inspected source responses; profiles.json for exact-site keys, assumptions,
source chains and frozen fingerprints. Some university pages and generated
PDFs change bytes between requests. Hashes identify reviewed copies, not live
assurances. No permission to substitute a different edition without review.
Programme/module facts and school topics are sourced; their relevance and
use of a whole grade are research assumptions pending human review. None of
the new mappings or labels is represented as researcher-adopted. Original
adoption provenance remains in the private baseline only.

* UiTM campus distribution (diploma pp.1-3 or degree p.2) links each exact
  code to its named campus. For the same undated award, central faculty plans
  and programme-wide module descriptions are used as reference only. AC120
  and AT113 also have explicit faculty branch lists. BA114/117/119 coded plans
  are hosted by Johor; FBM programme pages also list Business Mathematics and
  relevant states. No claim of delivery for a particular intake. Do not extend
  to other sessions, modes, locations or differently sourced identities.
* MAT112 covers simple/compound interest, corresponding to Form 3 Maths 3.1.2.
  FIN420 covers time value of money; compound growth is one introductory
  application. This is a weaker conceptual bridge, not proof of suitability
  for HR, retail, international business or transport. These four have common
  core plans, so they genuinely tie on this evidence.
* Segamat CS110 uses MAT133 trigonometry, not a claim that all computing is
  Maths. EE112 has separate Johor and Penang EPO243 transformer synopses.
  Penang EM110 has both MEC132 projection and ELE291 transformer evidence.
* UTM JB 2026/27 identity checked separately from topic evidence. SKMTH uses
  drawing and dynamics, SKTNH radioactivity. Admissions documents establish
  identity only. DSKP copies are on a school site, not authenticated against
  a current ministry master. No inference from code, title or reputation.

Abstentions and next reviews
----------------------------
112 programmes with no usable profile; 208 unscored offerings including
siblings. Review reasons in inventory.json (primary reason per programme):
- 70 no reviewed module-to-school-topic match. Obtain exact award/module plans,
  linked to catalogue site and mode, then syllabus topics and DSKP standards.
- 19 curriculum leads without a reviewed school topic. #51,125,156,175,236,
  237,524,340,342,343,445: require module content beyond general management,
  economics and finance. #192,195,196,251,289,364,454: software, data and
  AI content does not establish an assessed school grade. #335: aeronautical
  engineering context alone cannot transfer a UTM module to UTHM.
- 11 lack recorded code and confirmed bridge including national streams.
- 7 have iCEPS leads only for the coded FIN420 link (#160-162,164,166,173,174).
  Confirm the actual delivery mode before use. Example:
  https://iceps.uitm.edu.my/images/iceps/akademik/prog_structure/degree/2024/pelan_ba280_04032024.pdf
- BA132 and BA141: business mathematics name without adequate module-code
  confirmation. PI009: cannot bind a specific foundation physics module.
- #405 SKMOH handbook vs SEMOH admissions: confirm code equivalence first.
- #322:284: server/academicResults.js accepts ASK and Computer Science as CS,
  but that many-to-one conversion cannot certify the original grade as ASK.
  Do not add CS to the five-grade vector without evidence and retraining.

Training and validation
-----------------------
fit.py reuses catalogue_tree_v1 features and synthetic policy. Enumerate
distinct five-grade tuples (MATH SCI BI BM HIST), remove the 1,000 v1 patterns
and sample 1,500 without replacement, seed 51214. Split 1,200/300 before
pairing with ten unique level/central/support signatures. A campus does not
increase training weight. Features: grade-point means and counts of central
and supporting groups and degree indicator. New profiles have central topics
only. Missing mapped grade or fingerprint drift abstains. -1 means no support
group, not an F. No IDs, titles, institution or interest as predictors.

SYNTHETIC_POLICY_GENERATED: strong if central mean >=7 and any mapped support
mean >=5; priority if central <5 or mapped support <3; otherwise developing.
At inference only sklearn DecisionTreeClassifier.predict assigns a class.
Tie order is display-only; all options remain accessible. Because the generator
uses the same features, even perfect scores only show policy imitation.

run-v2/evaluation.json: training 12,000 pairs, class counts 4506/3822/3672.
Holdout 3,000 pairs. Rows actual, columns predicted: priority/developing/strong.
  1057    0    0
     0 1043    0
     0    0  900
Tree depth 5, 8 leaves. Train/holdout accuracy and macro-F1 1.000.
Most-frequent dummy accuracy 0.3523, macro-F1 0.1737. Leave each central/support
combination out across levels, evaluate unseen students on held-out combination:
7 folds, macro-F1 1.000 each. Not external validation. Central mean accounts for
82.6% impurity importance. Compare AECCB vs EACCB: EE112 responds to Science,
CS110 to Maths, EM110 uses both. Courses with identical inputs cannot be
distinguished. Do not interpret tiers as probability or a guaranteed Top 3.

Local checks from project root (Windows CMD)
---------------------------------------------
Requires original trusted private evidence (docs/PUBLIC-REPOSITORY.txt),
the local matching MySQL catalogue, and the matching sklearn 1.9.1 environment.
  node scripts\review-phase5f.mjs
  node scripts\review-phase5f.mjs tmp\fresh-5f
  machine_learning\.venv\Scripts\python.exe machine_learning\catalogue_tree_v2\test_v2.py
  machine_learning\.venv\Scripts\python.exe machine_learning\catalogue_tree_v2\fit.py tmp\new-5f-run
  node scripts\check-phase5d.mjs --phase5f
  node --test tests/node/phase5f.test.js
  node --test --test-concurrency=3 tests/node/*.test.js
  npm run build
  set "COURSE_RECOMMENDATION_CATALOGUE_VERSION=v2"
  npm run dev
Local dev defaults to v2 with trusted assets, feature flags and student opt-in.
Use v1 to roll back; direct API requires explicit v2. Audit v1 with the version
set to v1. Never replace historical assets. New evidence requires human review,
fresh output directories, new version and independently reviewed hash pin.
The live check uses synthetic inputs and only programme/offer reads.

Executed: live check passed both modes x five fields across all five levels,
including general routes, exact sites, predictions vs reference-only sites.
355/355 Node including legacy tests; separately 2/2 new 5F tests plus three
catalogue regression checks passed. Parallel Vite test harness logged WebSocket
port 24678 contention without assertion failures. Python: 4 v2 + 4 v1 + 18
five-field + 10 course ranking passed. npm run dev + isolated unified browser
test passed, including exact Segamat-only prediction, Save, duplicate retry,
ownership, history, mobile, EN/BM PDF downloads and engineering pagination.
Synthetic isolated DB only, no real student Save. English PDF visually checked,
both language versions text checked. Vite build passed with chunk-size warning.
