# Phase 5K · Automatic local roadmap ranking

Start Laragon MySQL on a prepared workstation with the original private evidence.
In Windows CMD:

```cmd
cd /d C:\laragon\www\EduPath
npm run dev
```

Look for **Trusted catalogue tree available for automatic local roadmaps**.
Open Education Roadmap, then use From Career Assessment (resolve any top tie)
or Create Custom Roadmap (choose the field). The first valid selection, Generate
Roadmap and Next options share the same server policy. No student model switch.

## Boundaries

- The browser sends the mode, field if needed and page, not a model choice.
  The unified API defaults an omitted ranking request to true only for development
  or an unset NODE_ENV, with preview, experiment and catalogue controls enabled,
  the five-field adapter selected and catalogue version v2. Normal local startup
  checks Python and private assets before advertising availability.
- Each ranked generation still verifies the pinned manifest, model, adapter,
  evidence and exact offering fingerprints. Missing grades, a changed site or
  an inference failure produce no fabricated prediction. Unsupported records
  remain available as references. A public clone alone is not sufficient.
- Test rollback by stopping the dev server, running
  `set "COURSE_RECOMMENDATION_ML_EXPERIMENT_ENABLED=false"` and starting again.
  Remove the temporary override in a fresh CMD window to return to local defaults.
  Direct API starts receive no development defaults. Legacy explicit requests
  retain their existing gates. Only isolated legacy browser tests enable
  `EDUPATH_LEGACY_PREVIEW_RANKING` for the old six-stage URL without catalogue flags.
- A new snapshot records the resolved request plus `recommendationBasis`:
  DECISION_TREE when at least one group has actual predictions, REFERENCE_ONLY
  otherwise. Check individual cards: a group may contain both kinds of options.
  Equal classes are tied. Synthetic policy labels are not admission decisions,
  probabilities or validated outcomes. No model or classification data changed.

## Form 4/5

The evidence pool combines the saved structured SPM alternatives with subjects
from active school packages matched by the existing PACKAGE_FIELDS and parent
mapping. Only the latter are added as schoolPackages in new snapshots. Neither
the grouping nor the package affects prediction, eligibility or candidate order.
Older snapshots read their own evidence only, never the latest packages.

The chips highlight general subjects and a small field-specific shortlist from
that pool, not a prescribed stream. Other options remain expandable. The practice
hint compares only valid unique results for subjects linked by FIELD_SUBJECTS;
it does not impute missing grades or set a pass threshold. Review the exact
programme and campus details separately for alternative admission pathways.

## Reproduce checks

Example observed with synthetic Computing profiles on the frozen catalogue:
Science A, English C, Bahasa Melayu C, History B. Only Mathematics differs.
The A case used Custom; the E case used Assessment with Computing highest.
Neither mode nor interest score is a predictor.

| Programme | Mathematics A | Mathematics E |
|---|---|---|
| Data Engineering (UT6481002) | Strong foundation | Preparation priority |
| Bioinformatics (UT6481003) | Strong foundation | Developing foundation |
| Software Engineering (UT6481006) | Strong foundation | Preparation priority |
| Computer Science diploma (CS110, offering 1648) | Strong foundation | Preparation priority |

The three degree programmes were tied for A. Bioinformatics appeared first for
E and the other degrees remained tied. The diploma is compared within post-SPM,
not against the degrees. These are observations, not expected values hardcoded
in the recommendation service. The catalogue run also checks both entry modes
in all five fields, including ICT with no predicted post-SPM programme.

```cmd
node scripts\audit-5h.mjs --phase5i
node scripts\check-final-catalogue.mjs
node --test tests/node/automaticRoadmap.test.js
node scripts\check-roadmap-dialog.mjs
npm run build
```

These catalogue checks use read-only access. The browser harness requires Edge
and a local Playwright module. Follow the [isolated demonstration instructions](../phase5j/README.md)
for synthetic accounts, Save, History and both PDF downloads. Never run write
tests on a live student database.
