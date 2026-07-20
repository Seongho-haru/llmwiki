---
name: wiki-lint
description: Use for a read-only LLM Wiki v2 health check covering source provenance, lifecycle placement, Obsidian links, contradictions, and MOC drift.
---

# Wiki Lint

Audit the target space without editing vault files. The Paperclip issue and comments hold the audit result.

## Checks

1. Source preservation violations or maintained pages incorrectly placed under `10_Sources/`.
2. Unsupported claims, circular citations, or pages whose `sources` references cannot be found.
3. Contradictory or stale claims, naming both pages and quoting the conflicting evidence.
4. Broken or ambiguous Obsidian wikilinks, including path, alias, heading, and block targets.
5. Lifecycle misclassification among notes, projects, knowledge, decisions, workflows, and MOCs.
6. Orphans and `90_Index/` MOC drift: missing navigation links, dangling links, or pages linked only from synthetic/generated artifacts.
7. Non-content artifacts accidentally indexed, including `.obsidian/`, `.trash/`, AppleDouble files, and generated OCR `_pages/` caches.

## Result

Comment on the operation issue with findings grouped as critical, medium, and low. Each finding includes the path, evidence, impact, and suggested follow-up operation. Add `필요한 데이터` for any finding that cannot be resolved from available sources; list the missing source type and files checked. If no findings exist, say so explicitly.

## Verification

- [ ] No vault file was modified, including MOCs and sources.
- [ ] Every finding has path, evidence, impact, and suggested action.
- [ ] Broken versus ambiguous links are distinguished.
- [ ] The issue comment includes severity counts and `필요한 데이터` or says none.

## Tools

`wiki_search`, `wiki_read_page`, `wiki_list_pages`, `wiki_list_backlinks`, `wiki_list_sources`, `wiki_read_source`. Always include `wikiId` and `spaceSlug`.
