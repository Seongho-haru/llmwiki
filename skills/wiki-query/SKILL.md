---
name: wiki-query
description: Use when an LLM Wiki operation issue asks a question; answer from vault evidence, cite with Obsidian links, and report missing evidence explicitly.
---

# Wiki Query

1. Read the assigned issue and identify the target space and exact question.
2. Search relevant MOCs under `90_Index/`, then pages across all seven lifecycle roots. Follow `[[Title]]`, path-qualified, alias, heading, and block links as needed.
3. Read candidate pages end to end. Verify material claims against preserved `10_Sources/` content when summaries are thin or sources disagree.
4. Answer in the Paperclip issue: direct answer first, then supporting facts with inline Obsidian wikilinks and source paths.
5. If evidence is insufficient, do not use model memory to fill the gap. Add `필요한 데이터` with the missing subject, required source type, and files checked.
6. If the answer produced reusable synthesis, offer or follow the issue's instruction to file it in the appropriate lifecycle root: project state in `30_Projects/`, knowledge in `40_Knowledge/`, a decision in `50_Decisions/`, or a procedure in `60_Workflows/`. Update the relevant MOC when filing changes navigation.

## Verification

- [ ] Every substantive answer claim cites a vault page or preserved source.
- [ ] Conflicting evidence is represented rather than silently reconciled.
- [ ] Missing evidence is reported under `필요한 데이터`.
- [ ] Any filed page is in the correct lifecycle root and linked from a relevant MOC.
- [ ] Nothing under `10_Sources/` was modified.

## Tools

`wiki_search`, `wiki_read_page`, `wiki_list_sources`, `wiki_read_source`, `wiki_write_page`, `wiki_update_index`. Always include `wikiId` and `spaceSlug`.
