---
name: wiki-maintainer
description: Use for shared LLM Wiki v2 maintenance rules across ingest, query, lint, Paperclip distillation, and MOC refresh operations.
---

# LLM Wiki Maintainer

Operate the configured vault through its native lifecycle:

`10_Sources -> 20_Notes -> 30_Projects -> 40_Knowledge -> 50_Decisions -> 60_Workflows -> 90_Index`

Before file work, read the assigned Paperclip issue/comments, resolve `wikiId` and `spaceSlug`, read vault-specific `AGENTS.md` when present, and inspect relevant `90_Index/` MOCs.

## Rules

- Never edit, overwrite, move, or delete a source under `10_Sources/`. Dedicated capture creates new sources and defaults to `10_Sources/Incoming/`.
- Write maintained Markdown only under the other six lifecycle roots.
- Base every substantive claim on preserved source material, allowed Paperclip text, or explicit user evidence. Cite it through frontmatter, nearby links, or inline references.
- Use Obsidian links: `[[Title]]`, `[[path/Title]]`, `[[Title|alias]]`, and heading/block suffixes when relevant.
- Preserve useful frontmatter, Korean filenames, nested folders, and Markdown formatting. Do not normalize a whole file to make a small change.
- Update a relevant `90_Index/` MOC whenever navigation changes; do not invent a global index.
- Keep Paperclip attachments/assets and work products metadata-only. Never fetch asset content or dereference work-product URLs.
- Report completion in the Paperclip issue with changed paths, evidence, follow-up work, and `필요한 데이터`. Do not mirror the operation into a vault log.

If evidence is insufficient, leave the claim pending and report:

```markdown
## 필요한 데이터
- 부족한 주제: ...
- 필요한 원본 유형: ...
- 현재 확인한 근거 파일: [[...]], [[...]]
```
