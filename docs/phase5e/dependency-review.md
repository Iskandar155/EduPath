# Phase 5 dependency security review

## 5F.3 — Zod 4 migration and residual risk (approval required)

This supersedes the earlier snapshots below. The full and production-only audits each moved from 14 entries (13 high, 1 moderate) to 13 entries (12 high, 1 moderate). Both still exit nonzero. No critical or dev-only findings. Twelve distinct advisory IDs in five packages remain; eight entries propagate them through Cheerio, cheerio-select, css-select, htmlparser2, parse5-htmlparser2-tree-adapter, parse5-parser-stream, @prisma/config and prisma. Do not add these counts.

### Validation compatibility

- Direct Zod 3.25.76 → 4.6.7, official npm registry, Node 24.18.0 / npm 11.16.0. [GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5) affects versions below 4.6.6. No peer conflict or additional direct dependency. No other package version change from 5F.2.
- Reviewed the [migration guide](https://zod.dev/v4/changelog). Zod 4 defaults inside partial objects would reactivate an inactive record on an unrelated edit. Use an optional status without the creation default for all five admin PUT schemas. Keep creation defaults and enum checks. Preserve the flat 422 message/errors/formErrors/fieldErrors envelope via z.flattenError; built-in diagnostic wording may differ. Assessment retains INVALID_ANSWERS and its custom errors.
- Preserve the prior UUID shape using z.guid() rather than the stricter RFC variant. Keep absent opaque answer/manifest fields routed to their existing downstream validators using explicit optional wrappers. Preserve untrimmed source strings with URL.canParse before the existing protocol/institution checks. No z.record schemas found. No changes to grade handling, field selection, recommendation rules or saved data.
- The 1 MB JSON body limit, existing grade/snapshot array limit of 100 and recursive admission rule depth/node checks remain. Some admin/import subject, programme and career lists have no explicit maximum. No arbitrary limit was added. If import sizes warrant additional bounds, agree on measured business limits separately. Zod 4 rejects unsafe integers; supported database IDs and revisions are within safe bounds. This is not a guarantee against resource exhaustion.
- Tests include rejected malformed JSON and bounded oversized input, status and response shapes, strict unknown fields, snapshot grades and extra fields, dynamic role-scoped requests and a no-write test double. Additional in-memory HTTP checks covered name-only edits of inactive records in each admin resource.

### Remaining findings

- css-what: [GHSA-4x64-245j-54h4](https://github.com/advisories/GHSA-4x64-245j-54h4), [GHSA-2xp8-p559-r942](https://github.com/advisories/GHSA-2xp8-p559-r942), [GHSA-9j36-46c5-8qff](https://github.com/advisories/GHSA-9j36-46c5-8qff)
- deepmerge-ts: [GHSA-ggr8-5vv4-36mx](https://github.com/advisories/GHSA-ggr8-5vv4-36mx)
- domutils: [GHSA-42h4-gpjh-8xhf](https://github.com/advisories/GHSA-42h4-gpjh-8xhf), [GHSA-qx47-vpjg-465w](https://github.com/advisories/GHSA-qx47-vpjg-465w), [GHSA-f3vc-4w2g-4762](https://github.com/advisories/GHSA-f3vc-4w2g-4762), [GHSA-5pwf-qwq7-cwxj](https://github.com/advisories/GHSA-5pwf-qwq7-cwxj), [GHSA-pvqx-4ghw-x6gp](https://github.com/advisories/GHSA-pvqx-4ghw-x6gp), [GHSA-67qx-9g9r-35qr](https://github.com/advisories/GHSA-67qx-9g9r-35qr)
- effect: [GHSA-7589-6fvf-x4pw](https://github.com/advisories/GHSA-7589-6fvf-x4pw)
- parse5: [GHSA-wp8c-jm64-5g84](https://github.com/advisories/GHSA-wp8c-jm64-5g84)

- Cheerio 1.1.2: 31 scripts and 11 Node tests import it. No direct server or student frontend usage found. Selector parsing (css-what), DOM traversal (domutils) and HTML parsing (parse5) can still consume resources or fail on hostile source material. Selectors are researcher-controlled; remote HTML is not trusted. Use reviewed local inputs and bounded jobs, keep collection away from public request paths and verify parser output against archived fixtures before any major replacement. Cheerio 1.2.0 still requires vulnerable major lines. Moving Cheerio to devDependencies could fit a server-only installation but would break collection tools on an omit-dev workstation. Retained its classification pending a documented deployment split; no audit suppression.
- Prisma 6.19.3: npm resolves the CLI through @prisma/client even with --omit=dev. @prisma/config pins deepmerge-ts 7.1.5 and effect 3.21.0. Config merge and template decoding are tooling concerns; no user-controlled Prisma configuration or schema templates found. Limit config to reviewed files. Await compatible parent support for deepmerge-ts 8.0.0 and effect 3.22.1 or later; no forced override, no Prisma major migration.
- Runtime check: Node load hooks observed 487 modules through API creation and PrismaClient construction, none of these five packages or Cheerio/@prisma/config. This check excludes later lazy loads and offline tools. Audit results are not a proof of exploitability or of safety. Explicit residual-risk approval is pending.


## 5F.2 — controlled remediation (release HOLD)

Node 24.18.0, npm 11.16.0. Both npm audits were repeated against the original and final locks. The 5F.1 notes below are historical, including their proposed versions. Final installed versions and disposition here take precedence.

| Audit | Before: critical / high / moderate | After: critical / high / moderate |
|---|---|---|
| Full | 4 / 19 / 4 (27) | 0 / 13 / 1 (14) |
| Production installation | 1 / 17 / 3 (21) | 0 / 13 / 1 (14) |

43 distinct advisory IDs before (one semver ID spans two ranges), 30 resolved, 13 remain in six originating packages. Both final audits return nonzero. No dev-only findings remain. The eight other affected entries propagate the underlying risks: @prisma/config, prisma, cheerio, cheerio-select, css-select, htmlparser2, parse5-htmlparser2-tree-adapter and parse5-parser-stream. Production installation does not imply public API reachability.

### Batches and compatibility

Checked npm registry manifests, engines, peers, parent constraints and advisory ranges. Reviewed available release notes and packaged changelogs; not every package published a standalone changelog. Install scripts disabled. Temporary resolver constraints selected supported transitive versions; no permanent overrides, new direct packages or major upgrades. Keep the lockfile with the manifest.

- A: Express 5.2.1 retained. body-parser 2.3.0 → 2.4.0 (private content-type 2.1.0 dependency), proxy-addr 2.0.7 → 2.0.8, qs 6.15.3 → 6.16.1; Multer 2.2.0 → 2.5.0 drops the concat-stream subtree. Compressed valid/malformed/oversize checks 200/400/413, profile upload, validation, password and re-login checks passed.
- B: react-router-dom and react-router 7.18.1 → 7.18.5 together, set-cookie-parser 2.7.2 → 2.7.3. Exact direct pin avoids npm selecting a later minor/patch. Navigation 3/3; the separate Vite scan of ignored HTML emitted cancellation messages during test shutdown.
- C: Vite 6.4.3 → 6.4.6, concurrently 9.2.4 → 9.2.5 (requires shell-quote 1.12.0 instead of 1.9.0, superseding minimum 1.11.0). JSX transform and command parsing passed.
- D: semver 6.3.1 → 6.3.2 (Babel), 7.8.5 → 7.8.6 (jsonwebtoken), PostCSS nanoid 3.3.16 → 3.3.18 and source-map-js 1.2.1 → 1.2.2, Tailwind/postcss-nested postcss-selector-parser 6.1.4 → 6.1.6 (drops cssesc). Selector, identifier, source map and JWT checks passed. npm ls --all passed per batch.

| Package | Status | Advisory IDs (links and ranges below) |
|---|---|---|
| body-parser | Resolved | GHSA-27r3-jxmh-p828 |
| css-what | Open | GHSA-4x64-245j-54h4, GHSA-2xp8-p559-r942, GHSA-9j36-46c5-8qff |
| deepmerge-ts | Open | GHSA-ggr8-5vv4-36mx |
| domutils | Open | GHSA-42h4-gpjh-8xhf, GHSA-qx47-vpjg-465w, GHSA-f3vc-4w2g-4762, GHSA-5pwf-qwq7-cwxj, GHSA-pvqx-4ghw-x6gp, GHSA-67qx-9g9r-35qr |
| effect | Open | GHSA-7589-6fvf-x4pw |
| multer | Resolved | GHSA-wc9g-mqfw-jrwm, GHSA-qfvm-cv95-jqjf, GHSA-qvfw-j98x-7q72, GHSA-535w-7cp7-47q4, GHSA-3pph-fpjx-jg34, GHSA-q7qp-rjg7-q26m |
| nanoid | Resolved | GHSA-2v37-7h3g-55p8 |
| parse5 | Open | GHSA-wp8c-jm64-5g84 |
| postcss-selector-parser | Resolved | GHSA-rj75-hqrm-r3gf, GHSA-67xj-gfww-g738 |
| proxy-addr | Resolved | GHSA-jqcg-44mw-7w3h |
| qs | Resolved | GHSA-x5fp-wj9c-mxmx, GHSA-4mjr-xmp4-gh2g, GHSA-6pq8-jhm2-2vcw |
| react-router | Resolved | GHSA-qwww-vcr4-c8h2, GHSA-2rq8-3rm6-2w8f, GHSA-qhgm-jj2j-75wj, GHSA-mjj8-rxh9-q8f5, GHSA-7m2v-44vx-v55w, GHSA-x8j4-g9rr-8j87, GHSA-8wpx-2pj4-ggvx |
| semver | Resolved | GHSA-rfgr-cjwv-66j6 |
| shell-quote | Resolved | GHSA-pqg4-j6r4-53mv |
| source-map-js | Resolved | GHSA-68fv-2mgg-jv7q |
| vite | Resolved | GHSA-698v-4r3x-3vcv, GHSA-r825-w8mm-5pxw, GHSA-587h-7wmj-h5pm, GHSA-9jrq-w75r-8gcw, GHSA-rq7h-c2jc-7f22, GHSA-p4f5-76q4-ffq7 |
| zod | Open | GHSA-mrhx-c7xc-m3w5 |

### Remaining decisions — no unapproved migrations

1. [Zod advisory](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5): 3.25.76 is the newest stable 3.x; first patch 4.6.6. The 1 MB JSON cap and bounded results arrays reduce risk but do not establish safety. Not every schema accepts arbitrary collections. In particular admin university programme/subject lists, nested requirement subjects and import arrays lack maxima in places. Public login is scalar, not an identified unbounded collection endpoint.
2. [Zod 4 migration](https://zod.dev/v4/changelog) needs approval. Inventory (server/*.js): validation and index (registration, login, profile, admin CRUD, ID coercion and shared 422 handler); academicResults and academicResultSnapshots (bulk grades, strict snapshot JSON); assessmentRoutes (attempt requests); courseRecommendation, courseRoadmap, roadmapRoutes and unifiedRoadmap (selection, save, history); catalogue, catalogueApproval, catalogueRoutes, courseDetails, referenceAdmin, reportRoutes (imports, approvals, queries and edits); requirements, requirementSchema, requirementManagement and requirementRoutes (recursive rules and nested subjects); reminders (dates and commands). Also scripts/check-coverage-draft.mjs.
3. First freeze accepted/rejected fixtures and exact API response shapes. Upgrade Zod in isolation. Check default short-circuiting, optional defaults, integer coercion, format checks, strict unknown keys, recursive unions and refinement issue paths. Retain err.issues and test a compatibility wrapper for deprecated flatten() to preserve fieldErrors/formErrors. Keep password byte limits and grade enums. Test bounded invalid arrays with synthetic data, historical snapshot decoding, both roles, assessment, both Roadmap flows, imports, reminders, regression and both audits before publication.
4. Cheerio's css-what 6.2.2, domutils 3.2.2 and parse5 7.3.0 require major changes for 8.1.0, 4.1.2 and 8.1.1. No student-facing parser import identified. External HTML collection remains exposed to malformed content. Restrict imports to reviewed inputs; prefer parent upgrades with parser and catalogue fixture comparisons.
5. Prisma 6.19.3 config pins deepmerge-ts 7.1.5 and effect 3.21.0 exactly. deepmerge-ts 8.0.0 is a major. [Effect 3.22.1](https://github.com/advisories/GHSA-7589-6fvf-x4pw) is same-major but outside the parent's exact pin. No untrusted template decoding or user-controlled config merge identified. Do not force an unproven override. Review a matched CLI/client upgrade separately and validate generation on isolated fixtures. No migration to the development DB.

Parent checks: even Cheerio 1.2.0 still requests parse5 ^7.3.0 and domutils ^3.2.2. cheerio-select 2.1.0 needs css-what ^6.1.0. Prisma 6.19.3 is the latest stable 6.x checked. No compatible parent release resolved these paths. Do not treat an npm suggested major downgrade as an upgrade.

References: [Zod migration](https://zod.dev/v4/changelog), [React Router changelog](https://reactrouter.com/changelog), [Vite 6.4.6](https://github.com/vitejs/vite/releases/tag/v6.4.6), [Multer](https://github.com/expressjs/multer/releases), [body-parser](https://github.com/expressjs/body-parser/releases). Package data checked against https://registry.npmjs.org/.

## 5F.1 baseline — historical

Source: npm audit --json and npm audit --omit=dev --json against the unchanged lockfile. Installed package manifests checked locally. Targets below are published versions outside the returned ranges, not a tested resolution. Advisory IDs link to GitHub; severity is per advisory, not a claim of exploitability.

27 affected package entries (4 critical, 19 high, 4 moderate), of which 21 remain with development dependencies omitted (1 critical, 17 high, 3 moderate). 43 distinct advisory IDs across 17 originating packages. Production means installed with --omit=dev, not necessarily reachable. Other entries propagate dependency risk: @prisma/config 6.19.3, prisma 6.19.3, cheerio 1.1.2, cheerio-select 2.1.0, css-select 5.2.2, htmlparser2 10.1.0, parse5-htmlparser2-tree-adapter 7.1.0, parse5-parser-stream 7.1.2, react-router-dom 7.18.1, concurrently 9.2.4. Prisma, Cheerio, react-router-dom and concurrently are direct; the others are transitive.

## Upgrade proposal (not applied)

1. Public request path: update body-parser, proxy-addr, qs and Multer within compatible ranges. Confirm resolved versions, rerun login, ownership, profile uploads, error handling and rollback-only integration. Assess Zod 4 separately in a compatibility branch; retain strict request limits until fixed.
2. Patch the React Router pair and Vite 6 toolchain. Keep dev/HMR/editor endpoints off untrusted networks. Verify proxy, redirects, both roles, browser and production builds.
3. Refresh remaining same-major tooling and both semver branches. For Cheerio and Prisma, select parent releases supporting the patched transitives; do not force incompatible overrides or downgrade Cheerio to 0.22.0. Keep Prisma client and CLI aligned, validate schema and generated client on isolated data. Restrict external document processing pending resolution.
4. Rerun both dependency audits and affected regressions. If a parent still pins an unsafe version, document the remaining path and keep clearance on hold. No automatic fixes or lockfile changes authorized.

## Installed versions, targets and applicability

### body-parser 2.3.0 → 2.4.0 (transitive, production)

Express JSON inflation is active before auth; compressed-body DoS relevant even with a 1 MB decoded limit. Refresh Express-compatible minor; retest compressed and invalid bodies.

- [GHSA-27r3-jxmh-p828](https://github.com/advisories/GHSA-27r3-jxmh-p828) · high · `>=2.0.0 <2.4.0` — body-parser vulnerable to Denial of Service via trailing bytes after a compressed request body

### css-what 6.2.2 → 8.1.0 (transitive, production)

Cheerio scripts use developer selectors, not student selectors. Major via parent; test selector parsing/serialization.

- [GHSA-4x64-245j-54h4](https://github.com/advisories/GHSA-4x64-245j-54h4) · moderate · `>=3.0.0 <8.1.0` — css-what accepts and re-emits raw CSS structural delimiters in selectors (scope-escape / CSS injection in consumers)
- [GHSA-2xp8-p559-r942](https://github.com/advisories/GHSA-2xp8-p559-r942) · moderate · `>=2.0.0 <8.1.0` — css-what: Deeply nested selectors overflow the parser call stack
- [GHSA-9j36-46c5-8qff](https://github.com/advisories/GHSA-9j36-46c5-8qff) · moderate · `>=3.0.0 <8.1.0` — css-what: Serializing deeply nested selector ASTs exhausts the call stack

### deepmerge-ts 7.1.5 → 8.0.0 (transitive, production)

Prisma config, no external recursive object input found. Major via compatible Prisma tooling; test configuration loading.

- [GHSA-ggr8-5vv4-36mx](https://github.com/advisories/GHSA-ggr8-5vv4-36mx) · high · `<8.0.0` — DeepmergeTS has stack exhaustion when merging recursive object graphs

### domutils 3.2.2 → 4.1.2 (transitive, production)

Cheerio import tools process external HTML, not public API traffic. CPU/stack risk during collection; feed and sorting helpers not directly called. Major: upgrade parser family together, retest offline corpus.

- [GHSA-42h4-gpjh-8xhf](https://github.com/advisories/GHSA-42h4-gpjh-8xhf) · high · `>=1.3.0 <=4.0.2` — domutils: Many nodes from deeply nested or wide documents cause excessive CPU use in removeSubsets()
- [GHSA-qx47-vpjg-465w](https://github.com/advisories/GHSA-qx47-vpjg-465w) · moderate · `>=3.1.0 <=4.0.2` — domutils: Deeply nested documents make find() and findAll() take quadratic time
- [GHSA-f3vc-4w2g-4762](https://github.com/advisories/GHSA-f3vc-4w2g-4762) · moderate · `>=1.1.0 <=4.0.2` — domutils: Deeply nested documents overflow the call stack during text extraction
- [GHSA-5pwf-qwq7-cwxj](https://github.com/advisories/GHSA-5pwf-qwq7-cwxj) · moderate · `>=1.0.0 <=4.0.2` — domutils: Deeply nested documents overflow the call stack in findOne(), existsOne() and getElementById()
- [GHSA-pvqx-4ghw-x6gp](https://github.com/advisories/GHSA-pvqx-4ghw-x6gp) · moderate · `>=1.5.0 <=4.0.2` — domutils: Comparing the positions of deeply nested nodes takes quadratic time
- [GHSA-67qx-9g9r-35qr](https://github.com/advisories/GHSA-67qx-9g9r-35qr) · high · `>=2.8.0 <=4.0.2` — domutils: Nested feed items multiply media objects in getFeed()

### effect 3.21.0 → 3.22.1 (transitive, production)

Prisma toolchain; no student-controlled template patterns found. Prefer compatible 3.x, avoid unreviewed 4.x.

- [GHSA-7589-6fvf-x4pw](https://github.com/advisories/GHSA-7589-6fvf-x4pw) · high · `<=3.22.0` — Effect: ReDoS in Schema.TemplateLiteral compiled regex

### multer 2.2.0 → 2.5.0 (direct, production)

Authenticated photo upload accepts multipart names and aborted requests. Memory storage, synchronous fileFilter: disk and async-filter advisories are not direct matches. Same major; retest upload limits, errors and cancellation.

- [GHSA-wc9g-mqfw-jrwm](https://github.com/advisories/GHSA-wc9g-mqfw-jrwm) · high · `<2.3.0` — multer vulnerable to Denial of Service via crafted multipart field names
- [GHSA-qfvm-cv95-jqjf](https://github.com/advisories/GHSA-qfvm-cv95-jqjf) · high · `=2.2.0` — multer vulnerable to Denial of Service via file descriptor leak on aborted uploads
- [GHSA-qvfw-j98x-7q72](https://github.com/advisories/GHSA-qvfw-j98x-7q72) · low · `<2.3.0` — multer vulnerable to file size limit bypass via async fileFilter race condition
- [GHSA-535w-7cp7-47q4](https://github.com/advisories/GHSA-535w-7cp7-47q4) · high · `<2.3.0` — multer vulnerable to Denial of Service via oversized array index in field names
- [GHSA-3pph-fpjx-jg34](https://github.com/advisories/GHSA-3pph-fpjx-jg34) · moderate · `>=2.2.0 <2.4.0` — multer vulnerable to Denial of Service via orphaned disk writes on aborted uploads
- [GHSA-q7qp-rjg7-q26m](https://github.com/advisories/GHSA-q7qp-rjg7-q26m) · high · `>=2.0.0 <2.5.0` — multer vulnerable to Denial of Service via a pending asynchronous fileFilter after request teardown

### nanoid 3.3.16 → 3.3.18 (transitive, development)

Build tooling only; no zero-size custom generator found. Patch with parent toolchain.

- [GHSA-2v37-7h3g-55p8](https://github.com/advisories/GHSA-2v37-7h3g-55p8) · high · `<3.3.18` — nanoid: custom generators can loop indefinitely when size is zero

### parse5 7.3.0 → 8.1.1 (transitive, production)

External HTML in catalogue scripts only; malformed documents remain a processing risk. Major via Cheerio; validate ESM/adapter compatibility.

- [GHSA-wp8c-jm64-5g84](https://github.com/advisories/GHSA-wp8c-jm64-5g84) · high · `>=7.0.0 <8.1.1` — parse5: denial of service through incorrect low-surrogate pairing

### postcss-selector-parser 6.1.4 → 6.1.6 (transitive, development)

Build-time CSS, no public selector input. Patch, rebuild and compare compiled styles.

- [GHSA-rj75-hqrm-r3gf](https://github.com/advisories/GHSA-rj75-hqrm-r3gf) · moderate · `<6.1.5` — PostCSS: Quadratic complexity in flat selector parsing allows CPU exhaustion
- [GHSA-67xj-gfww-g738](https://github.com/advisories/GHSA-67xj-gfww-g738) · moderate · `>=4.0.0-rc.0 <6.1.6` — postcss-selector-parser: Quadratic complexity in selector parsing allows CPU exhaustion

### proxy-addr 2.0.7 → 2.0.8 (transitive, production)

Express dependency. No trusted proxy subnet or IP-based authorization configured; reported spoofing precondition not observed. Patch and verify forwarded-address handling before enabling trust proxy.

- [GHSA-jqcg-44mw-7w3h](https://github.com/advisories/GHSA-jqcg-44mw-7w3h) · critical · `>=1.1.0 <2.0.8` — proxy-addr vulnerable to IP spoofing via IPv4-mapped IPv6 trust subnet

### qs 6.15.3 → 6.16.1 (transitive, production)

No extended query parser or app calls to comma serialization identified. Minor; retest arrays, pagination and query rejection.

- [GHSA-x5fp-wj9c-mxmx](https://github.com/advisories/GHSA-x5fp-wj9c-mxmx) · moderate · `>=6.14.2 <=6.15.3` — qs array-limit bypass via bracket-key comma parsing
- [GHSA-4mjr-xmp4-gh2g](https://github.com/advisories/GHSA-4mjr-xmp4-gh2g) · moderate · `>=2.2.5 <6.16.0` — qs: Denial of Service via Attacker Controlled isBuffer
- [GHSA-6pq8-jhm2-2vcw](https://github.com/advisories/GHSA-6pq8-jhm2-2vcw) · moderate · `>=6.7.0 <=6.16.0` — qs : qs.stringify with arrayFormat 'comma' throws an uncaught TypeError on array elements carrying a non-callable own toString (DoS)

### react-router 7.18.1 → 7.18.5 (transitive, production)

Via direct react-router-dom 7.18.1. Client-side path matching reachable; no RSC, SSR manifests, turbo streams or server actions found. No untrusted redirect() identified. Patch both together and test navigation, redirects and long paths.

- [GHSA-qwww-vcr4-c8h2](https://github.com/advisories/GHSA-qwww-vcr4-c8h2) · high · `>=7.12.0 <7.18.2` — React Router: RSC Mode CSRF Bypass Allows Action Execution Before 400 Response
- [GHSA-2rq8-3rm6-2w8f](https://github.com/advisories/GHSA-2rq8-3rm6-2w8f) · high · `>=7.0.0 <7.18.5` — React Router: Unauthenticated denial of service via unbounded route-manifest path expansion during SSR document rendering
- [GHSA-qhgm-jj2j-75wj](https://github.com/advisories/GHSA-qhgm-jj2j-75wj) · high · `>=7.0.0 <7.18.5` — React Router: Prototype Pollution via Vendored turbo-stream Deserializer
- [GHSA-mjj8-rxh9-q8f5](https://github.com/advisories/GHSA-mjj8-rxh9-q8f5) · moderate · `>=7.11.0 <7.18.4` — React Router: Cross-site Scripting due to escapeHtml use in meta refresh HTML attributes
- [GHSA-7m2v-44vx-v55w](https://github.com/advisories/GHSA-7m2v-44vx-v55w) · moderate · `>=6.4.0 <7.18.3` — React Router: Open redirect via tab character in redirect() paths — bypass of the CVE-2026-53669 / CVE-2026-40181 normalization
- [GHSA-x8j4-g9rr-8j87](https://github.com/advisories/GHSA-x8j4-g9rr-8j87) · high · `>=6.0.0 <7.18.3` — React Router: Polynomial-time ReDoS in matchPath and matchRoutes trailing-slash handling
- [GHSA-8wpx-2pj4-ggvx](https://github.com/advisories/GHSA-8wpx-2pj4-ggvx) · moderate · `>=7.12.0 <7.18.3` — React Router: Cross-scheme CSRF bypass in Origin validation

### semver 6.3.1 / 7.8.5 → 6.3.2 / 7.8.6 (transitive, production)

Two dependency paths, one advisory. JWT library uses runtime version checks, not user-supplied ranges. Patch in each major; verify JWT and tooling.

- [GHSA-rfgr-cjwv-66j6](https://github.com/advisories/GHSA-rfgr-cjwv-66j6) · moderate · `>=7.0.0 <7.8.6` — node-semver has Regular Expression Denial of Service (ReDoS) in range parsing
- [GHSA-rfgr-cjwv-66j6](https://github.com/advisories/GHSA-rfgr-cjwv-66j6) · moderate · `>=6.0.0 <6.3.2` — node-semver has Regular Expression Denial of Service (ReDoS) in range parsing

### shell-quote 1.9.0 → 1.11.0 (transitive, development)

Via concurrently 9.2.4. Static npm scripts, no user-controlled comment/token arrays found. Minor within 1.x; test Windows launcher quoting.

- [GHSA-pqg4-j6r4-53mv](https://github.com/advisories/GHSA-pqg4-j6r4-53mv) · critical · `>=1.8.4 <1.11.0` — shell-quote: `quote()` command injection via a line terminator in a token after a `{ comment }` token

### source-map-js 1.2.1 → 1.2.2 (transitive, development)

Build tooling; untrusted indexed maps not accepted from students. Patch and rebuild.

- [GHSA-68fv-2mgg-jv7q](https://github.com/advisories/GHSA-68fv-2mgg-jv7q) · high · `>=1.0.0 <1.2.2` — source-map-js allows event-loop denial of service through indexed source-map section offsets

### vite 6.4.3 → 6.4.6 (direct, development)

Development only; loopback plus Laragon proxy. Windows editor integration relevant; non-Windows path issue conditional, custom middleware not found. Restrict network access, patch 6.x, test HMR and proxy.

- [GHSA-698v-4r3x-3vcv](https://github.com/advisories/GHSA-698v-4r3x-3vcv) · moderate · `<=6.4.3` — launch-editor: escapeCmdArgs() omits % escaping on Windows
- [GHSA-r825-w8mm-5pxw](https://github.com/advisories/GHSA-r825-w8mm-5pxw) · moderate · `<=6.4.3` — launch-editor: Editor CLI flag misinterpretation causing arbitrary command execution for some editors
- [GHSA-587h-7wmj-h5pm](https://github.com/advisories/GHSA-587h-7wmj-h5pm) · high · `<=6.4.3` — launch-editor: `fs.existsSync()` existence check can be bypassed on Windows
- [GHSA-9jrq-w75r-8gcw](https://github.com/advisories/GHSA-9jrq-w75r-8gcw) · low · `<=6.4.3` — Vite: Cross origin script execution through Vite custom middleware
- [GHSA-rq7h-c2jc-7f22](https://github.com/advisories/GHSA-rq7h-c2jc-7f22) · moderate · `<=6.4.3` — Vite: Files outside `server.fs.allow` could be served when project paths match system paths on non-Windows machine
- [GHSA-p4f5-76q4-ffq7](https://github.com/advisories/GHSA-p4f5-76q4-ffq7) · critical · `>=4.0.0 <6.4.6` — Vite: Network-exposed development server permits remote code execution

### zod 3.25.76 → 4.6.7 (direct, production)

Public JSON validation, including arrays. Request cap limits but does not prove safety. Major migration: review errors, defaults, strict objects, coercion and Prisma schemas; no patched 3.x identified.

- [GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5) · high · `<4.6.6` — Zod can exhaust memory while validating oversized constrained collections
