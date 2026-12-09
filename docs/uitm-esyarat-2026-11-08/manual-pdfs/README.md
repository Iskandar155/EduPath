# Remaining UiTM evidence needed

Place manually obtained official documents in this folder. Keep the original
filename, and add a text file with the official download URL and retrieval date.
Files are not imported automatically: their printed programme code, university,
award level, route and campus scope must be checked first.

## PDF access / identity exceptions

| Code | Exact public URL checked | Observed result | Needed evidence |
| --- | --- | --- | --- |
| FF125 | https://mediaserveroa.uitm.edu.my/prod/bpp_syarat/syarat/UITM-FF125.pdf | HTTP 404 | Official FF125 requirements, duration and teaching campus |
| FF125 | https://mediaserveroa.uitm.edu.my/prod/bpp_syarat/syarat/UiTM-FF125.pdf | HTTP 404 | Same; neither filename is linked by the collected e-Syarat HTML |
| AD290 | https://mediaserveroa.uitm.edu.my/prod/bpp_syarat/syarat/UITM-AD290.pdf | HTTP 200, but document prints **AD292** | A document actually describing the existing AD290 award, or an official identity crosswalk |
| AD291 | https://mediaserveroa.uitm.edu.my/prod/bpp_syarat/syarat/UITM-AD291.pdf | HTTP 200, but document prints **AD293** | A document actually describing the existing AD291 award, or an official identity crosswalk |

FF125 must not inherit FF115 criteria just because both concern animation.
AD290/AD291 must not inherit AD292/AD293 criteria from misleading filenames.
The two downloaded PDFs have been processed and their identity mismatch recorded;
the correctly coded AD292/AD293 documents were imported to their own records.

## Missing programme-specific campus assignments

FF125, ED267, ED268, ED269, ED270, EH230, EH253, FF248, FF249, MC269,
CS251, CS253, FF244, FF245, PH260, AD292, AD293, CS291.

The existing legacy records ID 17, 18 and 24 also lack an unambiguous official
code/award match. ID 24 was already archived before this task. None was merged,
renamed or removed. Their existing durations and student references remain intact.

Campus distribution is a programme reference, not a guaranteed future intake
allocation. Faculty contact addresses alone are not sufficient campus evidence.

## Downloads that were recovered successfully

All 268 PDF links collected from e-Syarat were obtained. BE243, BE254 and LG243
initially returned 404; case-corrected direct public filenames succeeded:

- https://mediaserveroa.uitm.edu.my/prod/bpp_syarat/syarat/UITM-BE243.pdf
- https://mediaserveroa.uitm.edu.my/prod/bpp_syarat/syarat/UiTM-BE254.pdf
- https://mediaserveroa.uitm.edu.my/prod/bpp_syarat/syarat/UITM-LG243.pdf

The legacy afb.my links led to Drive HTTP 401 pages; public download URLs led
towards Google sign-in and were stopped. Authentication was not bypassed.
Those failures no longer block these three programmes because the official
direct PDFs were downloaded and processed. Exact redirect chains are retained
in `../downloads.json`.

The supplementary MC269 faculty URL
https://masscomm.uitm.edu.my/index.php/degree/mc249 returned HTTP 404. Its
programme-specific requirements and duration are nevertheless available from
the downloaded e-Syarat PDF; only campus evidence is outstanding.
