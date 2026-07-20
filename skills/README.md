# LLM Wiki Maintainer Skills

These managed company skills operate a native LLM Wiki v2 Obsidian vault. Paperclip installs them on the Wiki Maintainer agent; the agent identity lives in `agents/wiki-maintainer/AGENTS.md`, while an optional vault-root `AGENTS.md` supplies local naming and formatting conventions.

| Skill | Use |
| --- | --- |
| [`wiki-maintainer`](./wiki-maintainer/SKILL.md) | Shared lifecycle, source-preservation, linking, MOC, and reporting rules. |
| [`wiki-ingest`](./wiki-ingest/SKILL.md) | Turn a captured source under `10_Sources/` into source-backed notes and durable pages. |
| [`wiki-query`](./wiki-query/SKILL.md) | Answer from vault evidence and optionally file durable synthesis. |
| [`wiki-lint`](./wiki-lint/SKILL.md) | Read-only audit for provenance, lifecycle, link, and MOC problems. |
| [`paperclip-distill`](./paperclip-distill/SKILL.md) | Distill allowed Paperclip text snapshots into project, knowledge, decision, and workflow pages. |
| [`index-refresh`](./index-refresh/SKILL.md) | Reconcile relevant MOCs under `90_Index/` with the real vault. |

Every skill must preserve `10_Sources/`, use Obsidian wikilinks, update relevant MOCs when navigation changes, and report evidence gaps under `필요한 데이터`. The assigned Paperclip issue and its comments are the work order and audit trail; skills do not maintain a synthetic vault activity log.
