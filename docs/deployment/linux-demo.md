# E.4.1 | Restricted EduPath demonstration on one Linux VM

**Preparation only. Do not run provisioning, migration or release commands until authorized.** E.3 evidence checkpoint: 779cd3f. No server, DNS, certificate, database transfer, DeepSeek request or GitHub push was made for E.4.

## 1. What the examiner will see

Browser → Caddy HTTPS with examiner IP allowlist → one Express process on 127.0.0.1:4000 serving Vite's React build and authenticated API → local MySQL 8.4 via Prisma. Photos use persistent private storage, not a Caddy file server. PDF/CSV generation stays local. Reboot recovery uses systemd, not a shell session.

**Default: saved AI only, USD 0.** Show the E.3 Computing and Engineering outputs via Recommendation History → View Roadmap. New plans are catalogue references until the optional [restricted live mode](#restricted-live-mode) is deliberately enabled for a dedicated synthetic Student. Real-student processing remains blocked. Do not disable production mode.

**No Python inference runtime.** Unified generation calls the Node adapter or returns unranked references; HTTP entry points reject experimental ranking. The separate classic comparison uses JS rules. The only Python spawn is in the inactive course-ranking adapter. Admin coverage can inspect optional historical files but handles their absence as unchecked, not validated. Keep the research files in Git/history and private evidence offline. Do not ship joblib, private source data, Python packages or a venv. See [historical testing](../formal-testing/decision-tree-testing-report.md) and [current verification](../formal-testing/final-testing-report.md#e3-deepseek-verification).

## 2. You: account, VM, network and SSH

1. Get approval for a restricted synthetic demo, an existing university subdomain and the public IPs of the presenter/examiners. A shared campus IP is not individual authentication; keep application logins private. If IPs cannot be restricted reliably, use an approved VPN or wait.
2. Create your own [Oracle Cloud Free Tier account](https://www.oracle.com/cloud/free/), complete email/phone and payment-card identity checks yourself, enable MFA and choose the home region carefully. [Signup constraints](https://www.oracle.com/cloud/free/faq/). Do not upgrade to paid service.
3. Compute → Instances → Create instance. Choose an Always Free eligible Oracle Linux 9 Arm image, VM.Standard.A1.Flex, **1 OCPU, 6 GB, 50 GB boot disk**. One small demo, not a capacity guarantee. No model subprocess or GPU. Build before admitting users. [Oracle quotas](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm) are shared. Expect $0 only if eligible, available and within allowances including IP, storage and traffic. Check estimate and usage before confirming; set alerts. If capacity is unavailable, retry another availability domain in the home region or use the local demo. Do not accept a paid alternative automatically. Idle VMs may be reclaimed; retain encrypted off-host backups.
4. Use a public subnet with internet gateway and public IPv4. Review **all** security lists, NSGs and host firewall rules: remove inherited broad SSH access only after confirming a second restricted session works. Allow TCP 22 from your address only. For Caddy HTTP-01 allow public TCP 80 for certificate validation and redirects; restrict TCP 443 to approved source IPs. Never open 3306, 33060, 4000, 5173 or 2019. No CDN. Set a DNS A record pointing the chosen name to the VM. Do not add AAAA unless IPv6 policy and routing are verified.
5. Generate a dedicated SSH key in the wizard or upload your public key. Save the private key outside the project with owner-only permissions. From Windows PowerShell, replace the examples below. Verify the fingerprint through a trusted console before accepting it. Oracle Linux uses opc ([SSH guide](https://docs.oracle.com/en-us/iaas/Content/Compute/Tasks/connect-to-linux-instance.htm)).

```powershell
ssh -i C:\Keys\fyp.key opc@SERVER_IP
```

## 3. You: prepare a private source handoff

GitHub is optional. Before any later authorized sync, review status, selected paths, staged diff and whitespace; run both public-stage audits including --local-identity-check. Check origin and branch divergence. Never force-push or include .env, demo login files, screenshots, uploads, private research or database dumps. Stop on conflicts. Use a reviewed release commit and keep deployment manual.

For a local archive without GitHub, once the deployment files are committed, confirm HEAD and use the tracked subset below. Inspect the archive before transfer. Do not copy the working tree. Run scp only after transfer approval.

```powershell
git rev-parse HEAD
git archive --format=tar --output=../edupath-source.tar HEAD package.json package-lock.json index.html vite.config.js src shared server public prisma docs/phase5d/programmes.json scripts/start-production.mjs scripts/package-runtime-deps.mjs deploy/linux
tar -tf ../edupath-source.tar
Get-FileHash ../edupath-source.tar
scp -i C:\Keys\fyp.key ../edupath-source.tar opc@SERVER_IP:
```

## 4. You: install prerequisites on the new server only

Use the signed [MySQL Yum repository](https://dev.mysql.com/doc/mysql-yum-repo-quick-guide/en/) for EL9, selecting 8.4 LTS ([Arm packages](https://repo.mysql.com/yum/mysql-8.4-community/el/9/aarch64/)). Install mysql-community-server. Install the verified [Node 24 Linux ARM64 archive](https://nodejs.org/dist/latest-v24.x/) with bundled npm under /opt/node (node executable at /opt/node/bin/node). Follow [Caddy's official installation guide](https://caddyserver.com/docs/install) for a current Caddy 2 with the systemd service. Confirm aarch64 availability; use the official signed binary/service procedure if the distro package is unavailable. Keep SELinux enabled. Install OpenSSL, tar, fontconfig and DejaVu Sans. Check actual font paths using fc-match. Never expose the default Caddy welcome site during setup.

```bash
export PATH=/opt/node/bin:$PATH
node -v
npm -v
mysql --version
caddy version
fc-match -f '%{file}\n' 'DejaVu Sans:style=Bold'
sudo useradd --system --home-dir /var/lib/edupath --shell /sbin/nologin edupath
sudo install -d -m 0700 -o edupath -g edupath /var/lib/edupath/uploads
sudo install -d -m 0700 /etc/edupath
sudo install -d -m 0755 /opt/edupath/releases
sha256sum edupath-source.tar
mkdir edupath-build
tar -xf edupath-source.tar -C edupath-build
cd edupath-build
npm ci --include=dev --include=optional
```

Compare the SHA-256 to the local archive **before** extraction. Use a fresh builder and no inherited VITE secrets. Store uploads and MySQL on persistent encrypted disk; preserve them through release changes. Configure mysqld bind-address and mysqlx-bind-address to 127.0.0.1, complete initial MySQL security setup and enable mysqld at boot. Set UTC DB sessions. Verify actual listeners.

## 5. You and database owner: isolated schema and import

Use only a new schema edupath_fyp. In the MySQL admin console create it with utf8mb4, a temporary schema-scoped migration/import login and a separate edupath_app loopback login with only SELECT, INSERT, UPDATE, DELETE on that schema. Never use root at runtime. Use unique credentials, private prompts and URL-encoded passwords. Back up and verify any existing target and uploads first; **stop if the intended new target contains data**. Never run these commands against development. In the builder use a private Bash session:

```bash
read -rsp 'New target migration URL: ' DATABASE_URL
export DATABASE_URL
node --input-type=module -e "const u=new URL(process.env.DATABASE_URL);if(u.hostname!=='127.0.0.1'||u.pathname!=='/edupath_fyp'||u.port!=='3306')process.exit(1)"
npx --no-install prisma validate
npx --no-install prisma migrate status
```

Stop on mismatched host or schema. Independently verify SELECT DATABASE(), @@hostname, @@port and SHOW TABLES using the migration login. Only the reviewed nine pending migrations on the empty target are expected. After explicit authorization:

```bash
npx --no-install prisma migrate deploy
npx --no-install prisma migrate status
npx --no-install prisma generate
```

Export **only from the frozen synthetic E.3 lab**, never the development schema. Stop lab writes first. Verify one synthetic Student, five results, five snapshots, one completed attempt and two DeepSeek saves belonging to that same ID; review JSON for private material. Record that synthetic numeric ID privately. Use a read-only MySQL login path. In a private directory use this Bash recipe with the reviewed schema name substituted; keep SQL outside Git. One invocation per table preserves import order.

```bash
set -euo pipefail
umask 077
read -rp 'Approved lab schema: ' lab
[[ "$lab" =~ ^edupath_b43_[0-9a-f]{32}$ ]]
mkdir handoff
for t in University Subject SubjectPackage EducationPathway CareerQuestion EducationProvider ProgrammeSource DegreeProgramme ProgrammeOffering ProgrammeEntryRequirement PathwayProgrammeRelation AcademicResult AcademicResultSnapshot AssessmentAttempt Recommendation; do
  mysqldump --login-path=lab --single-transaction --no-create-info --no-tablespaces --skip-triggers --skip-add-locks --skip-disable-keys --compact --complete-insert --set-gtid-purged=OFF --result-file="handoff/$t.sql" "$lab" "$t"
done
sha256sum handoff/*.sql
```

Never transfer User, StudentProfile, sessions, media, reminders, migration ledger or the E.3 password. Inspect each SQL file; allow only expected data INSERTs with matching table/column lists. Reject unexpected SQL, disabled foreign keys, sensitive metadata or private paths. Verify hashes after encrypted transfer. On the server use a **new** matching Student ID, synthetic name, fresh unique example.invalid email and locally generated bcrypt password hash (bcryptjs cost 12, not plaintext). Prepare private owner.sql with explicit User columns id, name, email, password, role STUDENT, status ACTIVE, updatedAt UTC_TIMESTAMP(3), plus StudentProfile with matching userId, new synthetic studentId and Form 3. Have the database owner review it. Keep the new password separate from SQL. Provision a separate disposable admin only if needed.

From the private transfer directory containing owner.sql and handoff/, use a temporary target-only login path. Never use --force. Verify table counts, row hashes and ownership on a disposable rehearsal first.

```bash
set -euo pipefail
umask 077
test ! -e import.sql
{
  echo "SET time_zone='+00:00'; SET NAMES utf8mb4; SET FOREIGN_KEY_CHECKS=1; START TRANSACTION;"
  for t in University Subject SubjectPackage EducationPathway CareerQuestion EducationProvider ProgrammeSource DegreeProgramme ProgrammeOffering ProgrammeEntryRequirement PathwayProgrammeRelation; do
    cat "handoff/$t.sql"
  done
  cat owner.sql
  for t in AcademicResult AcademicResultSnapshot AssessmentAttempt Recommendation; do
    cat "handoff/$t.sql"
  done
  echo 'COMMIT;'
} > import.sql
mysql --login-path=fyp-import --database=edupath_fyp --default-character-set=utf8mb4 < import.sql
```

Require InnoDB, no DDL or implicit commits. On any error stop; never rerun into partially populated tables. Before startup compare all 11 reference sets and keyed digests, four universities, 473 programmes, 1,043 offerings, 7,118 requirement rows, 29 FK mappings, nine migrations and exact synthetic snapshot relationships. Revoke import privileges and secure the handoff. Do not use db push, reset or seed.

## 6. You: assemble and protect the release

Back in the clean builder as opc, use a fresh release name. Remove migration credentials from the shell. The [assembler](../../deploy/linux/assemble.sh) runs npm run build with /api and the existing isolated runtime packager on the target architecture. Do not upload Windows node_modules or serve the builder. It excludes source maps, PHP and local uploads. Check the staged output before installation.

```bash
unset DATABASE_URL
export PATH=/opt/node/bin:$PATH
bash deploy/linux/assemble.sh "$HOME/edupath-candidate"
```

Verify native Prisma/Sharp, no private files, no development dependencies or unexpected links. The uploads link must point to /var/lib/edupath/uploads. As root install the candidate read-only to the service user. First installation only, no existing current link or release directory:

```bash
sudo cp -aT "$HOME/edupath-candidate" /opt/edupath/releases/fyp1
sudo chown -hR root:root /opt/edupath/releases/fyp1
sudo ln -s /opt/edupath/releases/fyp1 /opt/edupath/current
sudo install -m 0600 deploy/linux/edupath.env.example /etc/edupath/runtime.env
sudoedit /etc/edupath/runtime.env
sudo install -m 0644 deploy/linux/edupath.service /etc/systemd/system/edupath.service
sudo systemd-analyze verify /etc/systemd/system/edupath.service
sudo systemctl daemon-reload
sudo systemctl enable --now mysqld edupath
```

Before starting, replace the origin with the exact HTTPS origin (no slash); use only the runtime MySQL login. Generate a fresh cryptographically random 32-byte unpadded base64url JWT secret privately and store it in the root-only file. Check both fonts and keep AI key/IDs empty. Never put secrets in Vite, chat or Git. The [unit](../../deploy/linux/edupath.service) runs the same entry as npm start, restarts on failure and writes only to private storage and temporary space. Check service status and restricted logs. Plain HTTP directly to port 4000 should be rejected.

## 7. You: Caddy and restricted HTTPS

Review the [Caddyfile](../../deploy/linux/Caddyfile) before installation. Replace the placeholder name and documentation IP with your DNS name and exact allowed public addresses, space-separated with /32 or /128. No public wildcard or forwarded client-IP trust. Use [direct peer matching](https://caddyserver.com/docs/caddyfile/matchers#remote-ip) and the cloud firewall together. Registration stays blocked. Do not use genuine data in forms. Persist Caddy certificate storage. Back up existing configuration and use a dedicated VM only.

```bash
sudo install -m 0644 deploy/linux/Caddyfile /etc/caddy/Caddyfile
sudoedit /etc/caddy/Caddyfile
sudo caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
sudo systemctl enable --now caddy
sudo systemctl reload caddy
```

[Automatic HTTPS](https://caddyserver.com/docs/automatic-https) needs a working public validation path. If HTTP-01 cannot be used, arrange an approved DNS challenge or managed certificate renewal; do not broaden examiner access. Do not disable SELinux or weaken TLS to fix a proxy error.

## 8. Future staging acceptance (not executed)

- From allowed and denied networks verify access boundaries, certificate chain, renewal, HTTP redirects, no direct backend exposure and denied registration. Require HTTPS /api/health 200, correct SPA deep links, exact origin allowlist, rejected foreign origin, trusted proxy handling, HSTS, CSP, anti-framing, nosniff and private no-store responses.
- Complete SEC-02 on the actual staging artifact: anonymous, peer, revoked and detached photo access denied; validate upload limits, export authorization and fields, no private assets, tokens or secrets. Check package isolation, Linux report fonts and PDF/CSV output. A successful build or local check is not this evidence.
- Inspect both frozen synthetic plans in History and verify no inference calls on saved records. For live mode use the additional checklist below. Test service recovery after authorized reboot, persistence of MySQL and private synthetic media, and restore a backup only into a separate disposable target. Keep encrypted off-host backups before changes. On failure restrict traffic and stop the service; use only a reviewed schema-compatible prior release. No automatic DB restore.
- Shut access after the demo. Keep public release on HOLD pending security, privacy, advisory, risk and updated testing decisions.

**E.4 local evidence:** Windows production build passed (existing chunk warning); Bash syntax and application configuration checks passed. WSL, Linux systemd and Caddy were unavailable locally. No native release assembly, export/import, migration, cloud action, DeepSeek call or staging validation was performed.

## Restricted live mode

Keep DEEPSEEK_STUDENT_ENABLED=false on this host. [Ordinary registered accounts](student-ai.md) require separate clearance and a separate deployment; never combine these modes.

**Optional E.4.1 procedure for the dedicated edupath_fyp schema only, after host approval.** Leave the base unit, production HTTPS, trusted proxy, application login, examiner IP restrictions and registration block intact. Never use a real account, genuine school records or a mixed database. Review catalogue titles and package subject labels as public data. Instruct examiners to enter synthetic grades and questionnaire responses only. Identity checks cannot determine whether someone manually entered genuine grades.

1. Provision each disposable ACTIVE STUDENT with a unique, lowercase UUIDv4 followed by @example.invalid and a separate password. Verify its numeric ID in the target database. Use a different account for each examiner. No Admin or ordinary lab-only ID grants production AI access.
2. Create private persistent quota storage once, outside all releases. In Bash on the host:

```bash
sudo install -d -m 0700 -o edupath -g edupath /var/lib/edupath/ai
sudo -u edupath bash -c 'set -C; umask 077; echo edupath-ai-cents-v1 > /var/lib/edupath/ai/spend.log'
```

   If the file exists, never overwrite it. Keep it across restarts, upgrades and rollbacks. Missing or malformed storage blocks billing. Preserve and reconcile it privately before recovery; a lost or restored older ledger could reset usage. The file records timestamps and synthetic numeric IDs only. Run **one** service process on one host with a local filesystem; not a distributed quota.
3. In the root-only /etc/edupath/runtime.env set DEEPSEEK_DEMO_ENABLED=true, DEEPSEEK_DEMO_ACCOUNTS to comma-separated `numericID:uuid-v4` pairs (UUID only, omit @example.invalid; no spaces), and DEEPSEEK_API_KEY to a dedicated restricted project key. Keep the template model and endpoint unchanged. Do not set the lab allowlist or use VITE variables. Only the exact string true enables the mode. Invalid enabled configuration blocks startup. Verify the actual database is edupath_fyp, not just the URL.
4. Review the [optional drop-in](../../deploy/linux/live-demo.conf.example) with the host operator. Install as /etc/systemd/system/edupath.service.d/live-demo.conf, replacing the reserved example address with narrowly approved current API host addresses and any required resolver addresses. Keep the unit's default IP deny, loopback access and all hardening. The drop-in clears the base unit's key removal and reinstates removal of the lab variable. Restrict host egress to necessary DNS and HTTPS; validate systemd BPF support, DNS changes and TLS. Do not grant unrestricted Internet access if addresses rotate.
5. Run sudo systemctl daemon-reload and sudo systemctl restart edupath. Check sanitized service status without dumping environment values. Confirm HTTPS, login, unauthorized accounts remaining reference-only, and the saved plans first. Only after separate spending approval, use the designated account to edit synthetic grades, complete a synthetic assessment, select From Career Assessment or Create Custom Roadmap and inspect the result. Choosing a field or opening an assessment can trigger generation immediately. Do not interpret a catalogue-only page as an AI result.
6. After the demo, set the flag false, clear the key and account list, move the optional drop-in outside the service directory, reload and restart. Revoke the dedicated key, retain the ledger and verify restricted egress and saved-plan access.

### Quotas and cost

Positive integers 1–9999 are required when enabled. Defaults: DEEPSEEK_DEMO_PER_MINUTE=3 outbound attempts per student per rolling 60 seconds, DEEPSEEK_DEMO_PER_STUDENT=10 total attempts per student, DEEPSEEK_DEMO_BUDGET_CENTS=20 shared cents for the whole demonstration, not per day. The first exhausted limit wins. Each outbound attempt reserves one cent durably before sending, even if it fails or times out. No automatic retries. Quota exhaustion returns 429; storage failure returns sanitized 503. Cache hits, coalesced duplicates and saved reads consume no further allowance. Cache: 15 minutes, 64 rankings in memory; three simultaneous calls maximum. Restart clears cached results, not quota.

The one-cent charge is a **conservative local reservation**, not provider metering. With 24,000 request bytes, estimating 25,000 uncached input tokens including framing and 600 maximum output at [Flash peak rates](https://api-docs.deepseek.com/quick_start/pricing) gives USD 0.00822 per attempt. Recheck pricing and token assumptions before enabling. This limits requests and reserved spend, not the vendor invoice if prices change. Use a separately capped or low-balance account, no automatic top-ups, and reconcile provider usage. If pricing or the budget cannot be bounded, keep live mode off.

E.4.1 evidence: 13 focused Node checks with mocked provider responses, including both workflows, account and schema restrictions, cooldown enforcement, duplicate coalescing, durable quotas and production HTTP controls. No provider calls, Linux deployment or actual HTTPS staging verification. SEC-02 remains blocked.
