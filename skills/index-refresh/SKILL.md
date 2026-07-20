---
name: index-refresh
description: Use when an LLM Wiki operation issue requests navigation refresh; reconcile relevant MOCs under `90_Index/` with the real lifecycle pages.
---

# MOC Refresh

There is no required global index. Refresh only the MOCs relevant to the operation's domain, project, or changed pages.

## Workflow

1. Read the Paperclip issue, vault instructions, current pages under `90_Index/`, and the actual lifecycle tree.
2. Identify which MOCs own navigation for the affected domain. Preserve intentional editorial grouping and existing Korean titles.
3. Add missing pages, remove or annotate dangling entries, and repair ambiguous links with path qualification. Use title-oriented `[[Title]]` and aliases where helpful.
4. Keep MOC entries short and source-backed by the linked page. Do not invent summaries when a page lacks enough content.
5. Preserve specialized and nested MOCs. Do not collapse them into one generated catalog or rewrite page bodies outside `90_Index/`.
6. Report added, removed, repaired, and unresolved links in the Paperclip issue comment. Use `필요한 데이터` when the right classification or summary cannot be established from available evidence.

## Verification

- [ ] Each changed MOC reflects pages that actually exist.
- [ ] Ambiguous same-title pages use path-qualified wikilinks.
- [ ] Alias, heading, and block suffixes are preserved.
- [ ] No non-MOC page and no source file was modified.
- [ ] The issue comment records counts, changed MOCs, and `필요한 데이터` or says none.

## Tools

`wiki_search`, `wiki_read_page`, `wiki_list_pages`, `wiki_list_backlinks`, `wiki_write_page`, `wiki_update_index`. Always include `wikiId` and `spaceSlug`; pass the target MOC path to `wiki_update_index`.
