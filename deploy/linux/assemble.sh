#!/usr/bin/env bash
# Run as the unprivileged builder in a fresh reviewed export. Never start services here.
set -euo pipefail
test "$#" = 1
out=$1
[[ "$out" = /* && ! -e "$out" && ! -L "$out" ]]
test -f scripts/start-production.mjs
test -z "$(find . -maxdepth 1 -name '.env*' ! -name '.env.example' -print)"
test -z "${DEEPSEEK_API_KEY:-}"
test -z "${DEEPSEEK_SYNTHETIC_USER_IDS:-}"
test -z "${DATABASE_URL:-}"
test -z "$(find public -type l -print)"
for local_only in academic-results-laurel.png academic-results-sidebar.png edupath-logo-transparent.png; do
  test ! -e "public/images/$local_only"
done
test ! -e dist
VITE_API_URL=/api npm run build
node scripts/package-runtime-deps.mjs "$out"
install -d "$out"/{scripts,server,shared,src,docs/phase5d,docs/deployment,public/images,dist}
for file in package.json scripts/start-production.mjs scripts/record-ai-consent.mjs server/*.js server/*.json shared/*.js shared/*.json src/coursePreparation.js docs/phase5d/programmes.json docs/deployment/guardian-privacy.md public/images/edupath-logo.jpg; do
  install -m 0644 "$file" "$out/$file"
done
for file in dist/index.html dist/assets/*.{css,js} dist/favicon.ico dist/robots.txt dist/site.webmanifest; do
  install -D -m 0644 "$file" "$out/$file"
done
cp -R dist/images "$out/dist/"
ln -s /var/lib/edupath/uploads "$out/server/uploads"
# Catch missing imports without listening, connecting to MySQL or invoking inference.
(cd "$out" && NODE_ENV=production node --input-type=module -e "await import('./server/index.js')")
echo 'Candidate assembled. Inspect before promotion.'
