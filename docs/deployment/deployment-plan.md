# EduPath deployment plan — F.1 Railway preparation

**Current target: [Railway Trial guide](railway.md).** Use its container, private MySQL tunnel and Railway TLS edge instead of the VM instructions below. Preparation only; real-student AI, public release and SEC-02 remain on hold.

## Earlier standalone Linux option (not Railway)

**Start with the [operator walkthrough](linux-demo.md)** and [Linux templates](../../deploy/linux/). The walkthrough supersedes the generic sequence below for this demo. Use the assembler once instead of separately building and packaging. Saved replay is the default; [restricted live inference](linux-demo.md#restricted-live-mode) requires an explicit switch, exact synthetic accounts, a persistent quota and a reviewed egress drop-in. Public deployment and SEC-02 remain on hold.

**Planning only · 30 December 2026 · main d944180a0fff05648de4d0fe4621ff6b87466b4c.** [Formal results](../formal-testing/final-testing-report.md): 53/54 passed including simulated UAT. SEC-02 is BLOCKED. Technical acceptance and public deployment remain **HOLD**. No resources provisioned, credentials created, files transferred, migrations applied or staging tests executed.

## Recommendation and cost

Run **one Linux VM**, one Node process, local MySQL and Caddy on one origin. The [E.2 recommendation adapter](deepseek-integration.md) uses server-side HTTPS, not a local Python process. Production ranking is off by default. Only approved synthetic lab or restricted FYP demo traffic may incur model charges; hosting estimates below exclude them.

| Option | Expected cost (USD) | Practical limits |
|---|---|---|
| First choice: [Oracle Cloud Always Free](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm), VM.Standard.A1.Flex, Oracle Linux 9 Arm64 | Target $0/month for 1 OCPU, 6 GB RAM, 50 GB boot disk if eligible and unused. At 744 hours: 744 OCPU-hours and 4,464 GB-hours against 1,500 and 9,000. | Free home-region capacity is not guaranteed. 200 GB combined free block/boot allowance across tenancy. Idle instances can be reclaimed after a qualifying seven-day period. Check console estimate, network/IP and backup charges before accepting. Do not assume a free trial is permanent. |
| Fallback for a fixed demo date: [DigitalOcean Basic Linux Droplet](https://www.digitalocean.com/pricing/droplets), Ubuntu 24.04 x64, 2 vCPU, 4 GiB, 80 GiB SSD | $0.03571/hour, about $0.86 per 24 hours or $24 monthly cap for compute. | [Billed even when off](https://docs.digitalocean.com/products/droplets/details/pricing/). Preserve verified backups and seek authorization before retiring resources. Less memory: build separately on matching architecture if necessary. |

Prices exclude taxes, extra traffic, DNS registration, retained disks and backup services. Use an approved university or existing domain subdomain if available. Recheck quotas and billing at provisioning; set budget alerts. Required: owner-controlled [OCI account](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier.htm) (usually phone and card verification) **or** [DigitalOcean account](https://docs.digitalocean.com/products/droplets/), DNS control, SSH key, restricted backup destination and authorized access to the approved source. Use MFA. No GitHub push required for a local release archive.

VM storage survives ordinary service restarts, not guaranteed instance loss. Neither design relies on request-triggered cold starts; the API must stay up for reminders and session cleanup. Measure concurrent peak memory, PDF generation and disk growth on the target before relying on it. Avoid tiny 1 GB instances and sleeping, ephemeral or static-only tiers. Keep the approved local setup available for a demonstration fallback, never as SEC-02 evidence.

## Readiness and decisions before implementation

1. **Real-student AI remains off.** The [adult-only preparation and privacy gates](student-ai.md) are separate from restricted demonstration access. No registration or self-reported age alone grants access. Require separate privacy, child-safety, data processing, spend and release approval before real use. SEC-02 and deployment verification are still outstanding.
2. **Keep rollback evidence private.** Preserve historical research assets locally. Do not ship private training inputs, Python environments or model binaries to enable recommendations.
3. **Infrastructure configuration, not a redesign:** configure target-native packages, fonts, persistent storage, secrets, DNS, service supervision, proxy and backups below. No schema change or dependency upgrade proposed. No target-native install, resource benchmark, restore, TLS or runtime certification yet.

## Compatibility evidence

- [Node 24 Linux builds](https://nodejs.org/dist/latest-v24.x/) and [MySQL supported platforms](https://www.mysql.com/support/supportedplatforms/database.html) cover the proposed architectures (Oracle Linux 9 Arm64 or Ubuntu x64). Use MySQL 8.4 LTS, not an implicit MariaDB substitute. Check case-sensitive schema names, utf8mb4, collation and UTC behaviour against the Windows source.
- Use glibc and OpenSSL 3. Prisma 6.19.3 uses native generation; installed target definitions include linux-arm64-openssl-3.0.x. The lockfile includes sharp 0.35.6 Linux Arm64/x64 and libvips binaries. Preserve optional packages. [Prisma platform requirements](https://www.prisma.io/docs/orm/reference/system-requirements) and [sharp installation](https://sharp.pixelplumbing.com/install/) do not replace native smoke checks.

## Configuration inventory

Use an access-controlled service environment outside the repository. Only the first row belongs in the browser build. Never include real values in documentation, process arguments, diagnostics or Git.

| Variable | Intended setting |
|---|---|
| VITE_API_URL | /api or unset, same origin; no secrets in Vite inputs |
| NODE_ENV / PORT | production via npm start; 4000, bound to 127.0.0.1 |
| CLIENT_ORIGIN | Exact canonical HTTPS origin, no trailing slash or wildcard; no Laragon origins |
| AUTH_TRUSTED_PROXIES | 127.0.0.1 for the single local Caddy hop only |
| DATABASE_URL | Private mysql URL with encoded nonempty credentials and staging schema. Separate temporary migration/import credentials from least-privileged runtime credentials. |
| JWT_SECRET | Unique cryptographically random 32+ bytes, canonical unpadded base64url within the validator's 43–256 character and diversity limits. Keep stable across restarts; never reuse local secrets. |
| COURSE_RECOMMENDATION_PREVIEW_ENABLED | true for Roadmap capability |
| DEEPSEEK_MODEL / DEEPSEEK_BASE_URL | Synthetic lab or opt-in FYP server only: deepseek-flash / https://api.deepseek.com |
| DEEPSEEK_API_KEY | Server-only secret, never VITE, browser or Git. Omit unless explicitly authorized for synthetic inference. |
| DEEPSEEK_SYNTHETIC_USER_IDS | Local lab only. Ignored in production. |
| DEEPSEEK_DEMO_ENABLED / DEEPSEEK_DEMO_ACCOUNTS | Default false / empty. Restricted production only: match ID plus UUID on edupath_fyp. |
| DEEPSEEK_DEMO_PER_MINUTE / PER_STUDENT / BUDGET_CENTS / LEDGER | See the [template](../../deploy/linux/edupath.env.example) for full variable names and persistent spending controls. |
| EDUPATH_REPORT_FONT / EDUPATH_REPORT_BOLD_FONT | Absolute readable Linux regular and bold TTF files, e.g. licensed DejaVu Sans pair; Windows Arial defaults are not portable |

Leave legacy preview off. Preserve [authentication limits](../../server/authSecurity.js) and one process: counters reset on restart and are not shared. Use UTC database sessions and verify Asia/Kuala_Lumpur scheduling. Keep development configuration separate.

## Deployment sequence — future approved work only

1. **Freeze and review the candidate.** Record commit, hashes, architecture and approvals. Export only tracked approved files from that commit to a clean builder. Do not build the local public folder with untracked assets. Keep the four local-only files, dumps, uploads, .env files, test data, screenshots and private research outside Git. Before any later authorized GitHub sync check status, staged diff, git diff --cached --check, both node scripts/audit-public-stage.mjs and its --local-identity-check mode; fetch and compare origin/main, stop on divergence. No automatic deployment from main.
2. **Prepare an isolated host.** Use an eligible image, encrypted persistent disk, restricted SSH and a non-root application service user. Install compatible Node 24/npm 11, MySQL 8.4, Caddy, OpenSSL and fonts. Bind MySQL and Node only to loopback. Restrict staging to approved testers at the firewall/VPN. Keep 3306, 4000 and Vite private. Separate staging keys, volumes and accounts from development.
3. **Prepare recovery first.** With the data owner's authorization, use a consistent MySQL backup of any existing target and preserve its private upload directory and configuration separately. Keep source recovery backups local, encrypted, access-restricted and outside Git. Record SHA-256, counts, engine/version, timestamp and migration status. Restore into a different disposable schema and compare counts, keys and hashes before changing a populated target. For a new empty schema record that fact. Never upload a full development backup. Stop on any unexpected data, SQL or target mismatch.
4. **Build in a clean matching Linux workspace.** Supply a dedicated staging URL only; verify host and SELECT DATABASE() before any writes. Use the project lockfile and local Prisma CLI. Do not omit build tools or optional native modules during preparation.

```sh
npm ci --include=dev --include=optional
npx --no-install prisma validate
npx --no-install prisma migrate status
```

5. **Deploy schema only after review.** An empty target can report pending migrations. Compare the nine tracked SQL files against the ledger, review all pending SQL on an isolated copy first, and halt for failed, unexpected or divergent history. Apply only reviewed pending migrations to the approved staging schema. Never use reset, db push, dev migrations or reseeding.

```sh
npx --no-install prisma migrate deploy
npx --no-install prisma migrate status
npx --no-install prisma generate
npm run build
node scripts/package-runtime-deps.mjs /opt/edupath/releases/candidate
```

Use a new, nonexistent release directory and a dedicated, versioned venv for each candidate. The dependency packager creates the release directory; it does **not** copy the application.

6. **Import only the approved catalogue.** Use a read-only, consistent snapshot from the verified reference copy. Review all columns including source metadata for private paths or identities. Export data only, explicit column lists, no DDL, triggers, accounts, migration ledger or operational logs. Preserve IDs, dates, JSON and fingerprints. Import into empty reference tables in one all-or-nothing transaction, with FK checks on, in this order:

   - University, Subject, SubjectPackage, EducationPathway, CareerQuestion, EducationProvider, ProgrammeSource
   - DegreeProgramme, ProgrammeOffering, ProgrammeEntryRequirement, PathwayProgrammeRelation

   Do not merge, remap, replace or ignore duplicate rows. Compare all 11 source/target table digests, 29 FK mappings and all nine completed migrations. Reference baseline: four universities, 473 programmes, 1,043 offerings and 7,118 requirements. Check mapped site IDs against evidence, not merely totals. No real accounts, personal rows or imported user media. Create disposable Student and Admin fixtures through an approved restricted provisioning procedure; startup creates neither an administrator nor a catalogue.
7. **Assemble the runtime** in the new candidate, preserving relative paths. Include package.json, scripts/start-production.mjs, audited server and shared modules/data, src/coursePreparation.js, docs/phase5d/programmes.json, public/images/edupath-logo.jpg for PDFKit and reviewed dist output. Keep private content out of dist. Use an independently writable persistent mount at server/uploads (no public static alias); back it up with the database. Keep detached images private pending an approved retention decision. Do not import genuine photos. Test authenticated image handling, 3 MiB file limit, PDFKit fonts/logo and CSV downloads.
8. **Verify runtime boundaries.** Confirm native Prisma queries, sharp and local catalogue/coverage metadata work from the packaged release. Preserve reviewed JS/JSON dependencies and historical snapshot rendering; Python inference is not part of this build. In default staging verify reference-only plans, no provider requests and no exposed keys. In the authorized synthetic lab or explicitly enabled isolated demo, allow outbound TLS to api.deepseek.com only for recommendation inference. Confirm generation, validated IDs, re-open, bilingual PDFs and no external calls for saved records.
9. **Run and supervise.** From the assembled release root, use `npm start` (node scripts/start-production.mjs) under a single systemd service with restart-on-failure, private environment file and writable media mount. Do not use npm run dev, the Vite server or clustering. Express serves the allowlisted SPA and /api, starts reminder processing and schedules revocation cleanup. Persist MySQL data and Caddy certificate state outside releases. Check actual imports, missing assets, cold requests, restart persistence and sanitized logs.
10. **Configure the staging edge.** Point a controlled DNS name to the VM. Route the entire site through Caddy to 127.0.0.1:4000. Example only, replace the reserved hostname:

```caddyfile
staging.example.invalid {
    reverse_proxy 127.0.0.1:4000
}
```

   Use [Caddy automatic HTTPS](https://caddyserver.com/docs/automatic-https) with persistent certificate storage. For restricted ingress use an approved DNS challenge/plugin or separately issued trusted certificate with renewal; do not assume public ACME validation can reach an allowlisted server. Do not permit plaintext application traffic. No exposed file root or extra proxy hop. Caddy's [forwarded header handling](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy#defaults) must reflect the actual TLS connection rather than trusting incoming client claims. Confirm GET /api/health through HTTPS returns ok and SPA deep links work. A health response alone does not verify MySQL, recommendation processing or authorization.

## SEC-02 exit checklist and rollback

Retain the original [SEC-02 requirement](../formal-testing/security-testing-report.md) and [staging handoff](../formal-testing/uat-execution-plan.md). On the approved isolated host only:

- Record exact release digest, operator, date, TLS chain, hostname, renewal, transport policy and network restrictions. Verify direct backend isolation, trusted forwarding, canonical allowed and disallowed origins and preflights.
- Verify HSTS, CSP, DENY framing, nosniff, referrer policy, private no-store and sanitized failures through the real proxy. Check authenticated, anonymous, peer, revoked and detached media cases, static path denial, invalid/oversized uploads, export authorization and field allowlists. No raw photo URLs or secrets; fail closed.
- Inspect actual runtime contents and bundles. The retained C.7 audits reported 12 high and one moderate full-tree entries, four high when omitting dev. Prior Windows packaging excluded standalone Cheerio, Prisma CLI/config, css-what, domutils, parse5, deepmerge-ts and effect. Recheck the Linux artifact; isolation is not a patch. Do not ship the builder or ordinary npm production tree.
- Retain sanitized observations and cleanup receipts. No staging target means BLOCKED. A control violation means FAIL. Stop access on unexpected disclosure, wrong target, evidence drift or data loss. Preserve evidence, return to the prior compatible release, and seek approval for any data restore into a separate recovery target; never overwrite development.
- Require owner decisions on residual advisories, script-readable tokens, offline logout, volatile limits, email ownership, photo retention and database availability. [Security evidence](../security-assessment/final-verification.md) and simulated UAT do not authorize public launch.
