---
name: backup-and-recovery
origin: prebuilt
source_url: "https://skills.sh (local-wrapper)"
owner_roles: ["devops"]
---

# Backup & Recovery (`backup-and-recovery`)

Defines automated database snapshot and recovery verification procedures for `Dev` and local QA environments.

## Operational Rules
1. Document backup/restore commands for `${PROJECT}` databases without embedding real credentials.
2. Ensure pre-migration snapshots are taken in `Dev` when `changed_layers` includes DB migrations.
