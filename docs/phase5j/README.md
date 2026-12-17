# EduPath | January 2027 demo card

Validated 16 December 2026. Use a disposable local student, never a live class account. Do not show the environment file, credentials or private research folders on screen.

## Rehearse on Windows

Start Laragon MySQL. Use the existing prepared workstation (Node dependencies, generated Prisma client, project Python environment and original trusted local evidence). From CMD:

```cmd
cd /d C:\laragon\www\EduPath
node scripts\audit-5h.mjs --phase5i
node scripts\check-final-catalogue.mjs --demo
```

These read the **current catalogue** with no student writes. The second prints the actual model runs; allow several minutes. For ordinary local startup use `npm run dev`. **For registration, editing grades or saving during rehearsal**, use the separate synthetic fixture instead. Supply the private marker path printed by the existing isolation tool (if no fixture exists, `node scripts\phase4g-isolation.mjs --create` provisions a separate DB, never reset the original). Keep ports 5275 and 4105 free.

```cmd
set /p "EDUPATH_5C_ISOLATION=Path to isolated environment.json: "
set EDUPATH_ISOLATED_PORTS=true
node --input-type=module -e "import {readIsolation,connectIsolation} from './scripts/phase4g-isolation.mjs'; import {spawnSync} from 'node:child_process'; const c=readIsolation(process.env.EDUPATH_5C_ISOLATION); if(!c.ready) throw Error('Incomplete fixture'); const db=await connectIsolation(c); await db.$disconnect(); Object.assign(process.env,{DATABASE_URL:c.databaseUrl,JWT_SECRET:c.jwtSecret,PORT:'4105',VITE_API_URL:'/api'}); process.exitCode=spawnSync('npm run dev',{shell:true,stdio:'inherit'}).status??1"
```

Open http://127.0.0.1:5275. Check for “Trusted catalogue tree available for automatic local roadmaps.” If absent, check the Python environment, private evidence and local flag overrides. Never bypass integrity checks. The disposable 8 December catalogue is frozen: use the read-only run above for exact Phase 5I counts and examples, not the fixture's inventory. Stop the rehearsal with Ctrl+C.

## Five-minute walkthrough

Grades below are in **Mathematics / Science / English / Bahasa Melayu / History** order. S = Strong foundation, D = Developing foundation, P = Preparation priority. Equal classes are ties. R = reference, not a prediction. Numbers after the slash are offering IDs, not scores.

1. **A · Computing (90 seconds).** Register a synthetic student, enter **A A A B B** in Academic Results. Complete the 15 questions: 5 for each Computing item, 2 for the other twelve. Choose **From Career Assessment**, then check the automatically generated predictions. Show the five stages, including Form 4/5 subject alternatives and the careers section.
2. **B · Same interest (60 seconds).** Change only the grade record to **E A C C B**, save and reopen the assessment roadmap on the trusted local installation. The interest is still Computing. Compare the real-catalogue runs below.
3. **C · Custom (60 seconds).** Set **A E C C B**, choose **Create Custom Roadmap**, select Engineering and check the automatic results. No assessment is required. Open **Next options** to show another page; return to page one before saving if that is the page you want.
4. **D · Explore (45 seconds).** Search by name, code, university or campus. For example, the Computing run includes Diploma in Computer Science 385/347 as a reference. Open its conditions: a missing campus or grade is not a rejection. Do not transfer another site's prediction. STPM is a route, not a made-up college.
5. **E · Save (45 seconds).** Save, open Recommendation History and reopen the plan. Use EN → PDF, then BM → PDF. Show the saved grades, campus, verification notes, alternative routes and linked conditions appendix.

### Observed Top 3 on the current catalogue

| Run | Post-SPM | Degrees |
|---|---|---|
| A | UiTM CS110 79/1648 Segamat S; STPM R; Jurusan Sains Komputer 456/419 R | UTM Johor Bahru: Data Engineering 414/376 S, Bioinformatics 417/379 S, Software Engineering 413/375 S |
| B | Same three options; CS110 now P, both references unchanged | Bioinformatics D, Data Engineering P, Software Engineering P |
| C | UTHM Pagoh Chemical Engineering Technology 324/286 S and Civil Engineering 319/281 S; UiTM Permatang Pauh Mechanical Engineering 89/1678 D | UTM Johor Bahru: Mechanical Engineering (Manufacturing) 406/368 S, Mechanical Engineering 404/366 D, Electrical Engineering 400/362 D |

**What to say:** “Interest chooses the field. The tree compares academic preparation only where there is a matching course profile. In B, Science stays A and Mathematics falls to E. Bioinformatics includes Science alongside Mathematics and both languages; Data and Software use Mathematics and the languages. English and BM also changed between runs A and B. Mathematics becomes a revision priority. In C the mixed-subject examples point to Science. The tree learned simulated labels; these are not probabilities or admission decisions.”

**If asked to isolate one subject:** Change only Mathematics in A: **A A A B B → E A A B B**. Direct v2 inference on the four exact Computing sites changed CS110, Data Engineering and Software Engineering from S to P, and Bioinformatics from S to D. This tests model response, not how an actual student's outcomes would change. See [validation notes](validation.md).
