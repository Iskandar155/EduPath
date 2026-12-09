# EduPath development and public GitHub synchronization

Preserve existing features, MySQL records, saved roadmaps and historical ML artifacts.
Never reset the database, run destructive migrations, force-push, reset --hard,
delete project files or replace unrelated remote history.

For each subsequent requested EduPath code change:
1. Inspect the affected implementation and make scoped changes.
2. Run relevant tests and npm run build; report failures honestly. Known legacy
   studentScope failures are documented, not permission to hide new regressions.
3. Review staged changes for secrets, student/researcher data and unintended files.
   Run the public-stage audit. Do not force-add ignored private artifacts.
4. Commit safe relevant changes with a descriptive message.
5. Fetch/check origin and push normally to https://github.com/Iskandar155/EduPath.git.
   Preserve history; stop for unresolved conflicts or missing authorization.
6. Verify the remote commit and report hash, branch and actual push status.

Keep .env, local research checkpoints, private data, uploads, database backups and
machine-specific outputs local. Read docs/PUBLIC-REPOSITORY.txt before publishing
research artifacts. A successful local build does not establish public-clone
reproducibility when private evidence is intentionally omitted.
