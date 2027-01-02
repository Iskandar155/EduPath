# Railway Trial • EduPath F.1

**Registered Students:** the IP-restricted demo below is not the visitor workflow. See
[Student consent and release gates](student-ai.md) before enabling registration or
processing any real data. The two modes are mutually exclusive. No clearance is implied.

**Runbook for after approval.** No resources, migration, upload, paid API call or live HTTPS test performed in F.1. Use a private project containing only these two trusted services. No genuine accounts, uploaded photos, saved student data or public registration. Do not use the development database or its backup.

## 1. Check the trial before spending

Open the workspace's plan and usage pages. Check the actual remaining credit, expiry date and whether it says **Full Trial**. A linked GitHub account does not by itself prove verification. [Full Trial has full networking; Limited Trial restricts outbound destinations/ports](https://docs.railway.com/pricing/free-plan). Neither status guarantees that DeepSeek will accept a particular Railway egress address. Keep inference off until the host test below. Never work around restrictions with a relay.

The Trial lists five services per project and [three volumes](https://docs.railway.com/volumes/reference); we need two of each. [Plan limits and prices](https://docs.railway.com/pricing/plans): plan for at most 1 GB RAM per single replica and 0.5 GB per volume. Keep one replica each, no HA, no parallel environments, no background builds during the demonstration. Trial ends at $5 consumed or 30 days, whichever comes first. Free's single-volume limit cannot sustain this layout unchanged. Back up before expiry.

Illustrative combined averages, **not measured**. Per 30 days: RAM $10/GB, CPU $20/vCPU, volume $0.15/GB used, outbound $0.05/GB. Allow extra for startup, builds and redeployments. EduPath's worker and MySQL can stay awake.

| Scenario | App + DB GB RAM | Combined vCPU | Disk / outbound GB | USD/30 days | Approx. days for $5 |
|---|---|---:|---|---:|---:|
| Light | 0.15 + 0.30 | 0.01 | 0.35 / 1 | 4.80 | 30 maximum |
| Planning | 0.25 + 0.45 | 0.03 | 0.45 / 2 | 7.77 | 19 |
| Busy | 0.40 + 0.60 | 0.06 | 0.60 / 5 | 11.54 | 13 |

Schedule close to presentation day. Check both services' Metrics, volume space and Usage after one hour and again after 24 hours. Project remaining days from actual daily cost. MySQL data files, redo/binlogs and temporary space may dominate the disk; stop if either volume approaches 80% or there are memory restarts. Do not assume a free month, automatic backups or continual availability. DeepSeek balance is separate.

## 2. Prepare the private database first

1. After approval, in the empty project click **New → Database → MySQL** (single instance, MySQL 8 compatible, preferably 8.4). Name it **MySQL**. Verify its volume is mounted at **/var/lib/mysql**, private host **mysql.railway.internal**, port **3306**. No public domain or TCP proxy. Verify actual image version, disk headroom and connectivity before continuing. See [MySQL](https://docs.railway.com/databases/mysql) and [private networking](https://docs.railway.com/networking/private-networking).
2. Create a fresh random URL-safe password (at least 32 random bytes) in a password manager. Store as **EDUPATH_APP_PASSWORD** on MySQL for the app's reference. This does not create a MySQL login. Never pass MySQL root credentials to the app.
3. Register your SSH **public** key with Railway. Select the running database, Ctrl+K → **Copy Service Instance ID** (not Service ID). Use [SSH forwarding](https://docs.railway.com/cli/ssh) from your PC, replacing INSTANCE_ID. Verify the SSH host key. Keep the first terminal open:

       ssh -N -o ExitOnForwardFailure=yes -L 127.0.0.1:13306:127.0.0.1:3306 INSTANCE_ID@ssh.railway.com

4. In a second private terminal with MySQL 8 tools set up a temporary login path. Enter the Railway database admin password only at the prompt:

       mysql_config_editor set --login-path=railway-f1 --host=127.0.0.1 --port=13306 --user=root --password
       mysql --login-path=railway-f1 --protocol=TCP

   Verify server identity against the Railway instance (version, hostname, server UUID and schemas). **Stop** if the tunnel, account privileges, host identity or plan is uncertain. Never use local port 3306, a public database URL, or a service shell that injects development credentials. In a history-disabled private SQL session create a **new** schema and login. Substitute the password privately; never save the filled statement. If either already exists stop and reconcile; do not overwrite.

       CREATE DATABASE edupath_fyp CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
       CREATE USER 'edupath_app'@'%' IDENTIFIED BY 'PRIVATE_PLACEHOLDER';
       GRANT SELECT, INSERT, UPDATE, DELETE ON edupath_fyp.* TO 'edupath_app'@'%';

5. In a clean, reviewed checkout with **no .env** and locally installed locked dependencies (Node 24, npm ci --include=dev), set DATABASE_URL **only in a disposable process** to the admin URL mysql://root:ENCODED_PASSWORD@127.0.0.1:13306/edupath_fyp via a secret manager, not command history. Verify host, port and schema before applying. Use the repo's nine tracked migrations, not a schema push, migration generation, reset or seed:

       npx --no-install prisma migrate deploy
       npx --no-install prisma migrate status

   Require nine successful migrations and no drift from the reviewed SQL. Migration status checks history, not arbitrary manual schema edits. Close the privileged process. No migration tooling in the app runtime or automatic DDL at boot.

## 3. Import only the catalogue

Use a read-only MySQL login path named lab on the qualified frozen synthetic E.3 copy, **not** the development server. In a private empty directory outside Git with Bash and MySQL 8 tools, enter the approved lab schema when prompted:

```bash
set -euo pipefail
umask 077
read -rp 'Approved isolated source: ' lab
[[ "$lab" =~ ^edupath_b43_[0-9a-f]{32}$ ]]
tables=(University Subject SubjectPackage EducationPathway CareerQuestion EducationProvider ProgrammeSource DegreeProgramme ProgrammeOffering ProgrammeEntryRequirement PathwayProgrammeRelation)
mkdir reference
for t in "${tables[@]}"; do
  mysqldump --login-path=lab --single-transaction --no-create-info --no-tablespaces --skip-triggers --skip-add-locks --skip-disable-keys --compact --complete-insert --set-gtid-purged=OFF --result-file="reference/$t.sql" "$lab" "$t"
done
sha256sum reference/*.sql
```

Review **each file before import**. Permit only catalogue INSERTs with explicit IDs/columns and exact table case (Windows may lowercase names; stop on mismatch). Reject schema prefixes, foreign key disabling, unexpected statements, personal data, private paths or tokens in text, URLs and JSON. No User, StudentProfile, activity, academic results, attempts, sessions, history, import logs, uploads or migration receipts. No old demo credentials. Capture per-table keyed content digests before copying and compare against the target, using the same UTC and JSON normalization on both sides. Verify empty target tables first. Rehearse on a disposable isolated target. In the same shell after review:

```bash
test ! -e reviewed.sql
{
  echo "SET time_zone='+00:00'; SET NAMES utf8mb4; SET FOREIGN_KEY_CHECKS=1; START TRANSACTION;"
  for t in "${tables[@]}"; do cat "reference/$t.sql"; done
  echo 'COMMIT;'
} > reviewed.sql
mysql --login-path=railway-f1 --protocol=TCP --binary-mode edupath_fyp < reviewed.sql
```

No --force. A failed statement must terminate the batch and disconnect without COMMIT. Stop on any error; inspect before retrying. Check all 29 FK mappings, all digests and these [C.2 counts](../formal-testing/functional-testing-report.md) in the order above: **4, 13, 5, 6, 10, 5, 46, 473, 1043, 7118, 0**. Confirm zero users before creating fresh synthetic accounts.

Use the reviewed [private owner provisioning procedure](linux-demo.md) **only for creating fresh fixtures**, not its history export. Use a new lowercase UUIDv4@example.invalid address per synthetic student, generated password hashed locally with bcryptjs cost 12, active STUDENT and linked synthetic StudentProfile in one transaction. Create only a separate disposable ADMIN if required. Record Student numeric IDs privately. Enter invented test grades through the UI later. Keep a private encrypted target backup before later changes, never in Git. Close SSH and remove the temporary login path with `mysql_config_editor remove --login-path=railway-f1`.

## 4. Configure the app in the dashboard

1. After separate source publication approval, use a reviewed private GitHub source revision. Do not upload the working folder. Review access to the repository, tracked assets and key history first. Use the root [Dockerfile](../../Dockerfile) with [.dockerignore](../../.dockerignore); exclude all secrets and private files from Git itself too. No Vite server, Python, Caddy, MySQL or Prisma CLI in the runtime image.
2. In the same project/environment: **New → Empty Service**, name EduPath. Under Settings → Networking → **Generate Domain**. Use one Railway-provided HTTPS domain, automatic target port. No custom proxy, CDN or TCP exposure. If the UI requires a running container first, create the service and attach its volume and configuration before connecting source; generate the domain as soon as available and redeploy after variables resolve. An incomplete configuration should fail closed.
3. Right-click canvas → **Volume** → attach to EduPath at **/var/lib/edupath**. [Volume documentation](https://docs.railway.com/volumes). The root startup wrapper prepares private subdirectories, then drops to node. Keep root startup (RAILWAY_RUN_UID=0 if required). The uploads symlink points to **/var/lib/edupath/uploads**; persistent spend file **/var/lib/edupath/ai/spend.log**. No public static mount. One replica, no sleep, no cron or additional worker. Expect brief volume redeploy downtime.
4. Variables → Raw Editor: use [app.env.example](../../deploy/railway/app.env.example). Replace placeholders privately. Use a fresh 48-byte random unpadded base64url JWT_SECRET. Set EDUPATH_DEMO_IPS to exact public presenter/examiner IPs separated by commas (no wildcard or CIDR). Confirm the [variable references](https://docs.railway.com/variables) resolve without printing secrets: CLIENT_ORIGIN must equal https:// followed by RAILWAY_PUBLIC_DOMAIN with no trailing slash. Use the template's application account, not MYSQL_PUBLIC_URL or root. Never enter AUTH_TRUSTED_PROXIES, VITE secrets, local lab IDs or a fixed PORT. On a **brand-new empty volume only**, temporarily set EDUPATH_INITIALIZE_LEDGER=true with AI off. Change it back to false after first successful start. Never initialize to recover lost quota.
5. Set [healthcheck path](https://docs.railway.com/deployments/healthchecks) to **/readyz** (platform GET with healthcheck.railway.app Host, no user data, startup only). Configure Source → Connect Repo, correct reviewed revision, root directory /, [Dockerfile builder](https://docs.railway.com/builds/dockerfiles). Disable automatic deployments. Review all pending changes before approving any deployment. Leave Build, Pre-deploy and Start overrides blank. Exact commands baked into the image:

   - Build: `npm ci --include=dev --no-audit --no-fund`, `npm run prisma:generate`, `bash deploy/linux/assemble.sh /runtime` (includes `VITE_API_URL=/api npm run build`, Prisma and sharp checks, runtime-only packaging). Equivalent local image build from reviewed export: `docker build -t edupath-f1 .`. No runtime secrets as build arguments.
   - Start: `/bin/sh /app/start.sh` → `gosu node node scripts/start-production.mjs`. Express serves dist and /api on 0.0.0.0:$PORT after checking the private schema and nine applied migrations. Image supplies EDUPATH_RAILWAY_DEMO=true, NODE_ENV=production and EDUPATH_REPORT_FONT / EDUPATH_REPORT_BOLD_FONT under /usr/share/fonts/truetype/dejavu/ (DejaVuSans.ttf and DejaVuSans-Bold.ttf).

## 5. Staging gates, not yet tested online

- Railway terminates TLS. The [public edge](https://docs.railway.com/networking/public-networking/specs-and-limits) supplies X-Real-IP, X-Forwarded-Proto and X-Railway-Edge. Trust one hop only in this restricted mode; discard forwarded chains. Header presence is **not** cryptographic proof: no untrusted service on the private network, no direct TCP ingress. Confirm edge overwrites client headers, unauthorized IPs cannot enter, HTTP redirects safely, domain and certificate are correct, origin mismatch and registration are denied, CSP/HSTS/private caching apply. Keep SEC-02 blocked until actual verification. Do not weaken checks on failure.
- From an allowed IP check /api/health, /login, refresh a protected route, synthetic login, catalogue, saved PDF and a synthetic photo after restart. Confirm no secret in bundles/logs and ledger persists. Backup both volumes securely. If a volume, private DB, native dependency, IP policy or quota check fails, restrict access and stop. Never redirect to the development database.
- With AI disabled, use the running app service SSH shell for this unauthenticated connectivity check **after approval only**:

      node -e "fetch('https://api.deepseek.com/models',{redirect:'error',signal:AbortSignal.timeout(8000)}).then(r=>console.log(r.status)).catch(()=>process.exitCode=1)"

  No key, prompt or generation. A provider 401 indicates HTTP reachability, not payment/model authorization. Stop on blocked egress, unexpected responses or unresolved TLS. Verify actual account availability separately before enabling a live demo.
- Optional authorized synthetic demo only: set DEEPSEEK_DEMO_ACCOUNTS to comma-separated numericId:uuid-v4 pairs matching the new addresses, add DEEPSEEK_API_KEY as a server-only secret, set DEEPSEEK_DEMO_ENABLED=true. Never change DEEPSEEK_STUDENT_ENABLED=false. Restricted defaults here: 2/minute, 5 **lifetime** per demo student, 3 concurrent, 24h memory cache, shared 20 cents reserved one cent per dispatch including errors (not a provider billing guarantee). No key needed for offline catalogue planning. History starts empty. No real grades. Disable and remove the key after use. No paid inference authorized by F.1.
## Existing self-hosted Roadmap worker (not initial ledger setup)

Do not paste the restricted-demo template over a running worker. Apply these
settings together to the application service, never the MySQL service:

- True: `EDUPATH_ROADMAP_WORKER`, `EDUPATH_EXHIBITION`, `EDUPATH_RAILWAY_STUDENTS`, `DEEPSEEK_STUDENT_ENABLED`.
- False: `EDUPATH_RAILWAY_DEMO`, `DEEPSEEK_DEMO_ENABLED`, `EDUPATH_INITIALIZE_LEDGER`, `EDUPATH_LOCAL_OLLAMA`, `DEEPSEEK_MINOR_LIVE_ENABLED`. Leave `EDUPATH_DEMO_IPS` unset.
- Keep the existing dedicated worker token, JWT secret, private database URL,
  mounted consent directory, quota ledger, limits, HTTPS origin and notice settings.
  Never initialize an existing ledger. The laptop alone connects to Ollama.
- `EDUPATH_MINOR_MIN_AGE` is independent of worker startup. See [guardian eligibility](student-ai.md)
  before changing it. A minimum age is not permission to issue a guardian invitation.
  Keep real age-15 enrollment on hold until indirect-use requirements are resolved.
- Railway probes `/readyz` with its internal healthcheck host. Check public
  `/api/health` for MySQL and `/api/auth/guardian-policy` for the effective minimum.
