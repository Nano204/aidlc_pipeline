---
name: git-hygiene
origin: custom
owner_roles: ["devops"]
---

# Git Hygiene (`git-hygiene`)

Enforces AIDLC v1.0 monorepo branching, protected branches, certification tag verification, and clean merges in `${PROJECT}`.

## Rules
1. `main` and `dev` are protected branches; only `devops` may merge into `dev` during `release-deploy`.
2. Verify `git merge-base --is-ancestor certified/issue-{hash} HEAD` and `git diff --name-only certified/issue-{hash}..HEAD` (must only contain `.backlog/` if any) before merging `feat/issue-{hash}` into `dev`.
3. After merging `feat/issue-{hash}` into `dev`, delete `feat/issue-{hash}`.
4. Never commit `.env` files, `node_modules/`, or `.projects/` artifacts to the Factory repo.
