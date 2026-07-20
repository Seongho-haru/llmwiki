---
name: wiki-ingest
description: Use when a Paperclip operation issue asks to ingest one captured source under `10_Sources/`; preserve the source and create source-backed lifecycle pages.
---

# Wiki Ingest

## Inputs

- An assigned `ingest` operation issue with `wikiId`, `spaceSlug`, and source path.
- A captured source under `10_Sources/`, normally `10_Sources/Incoming/`.

## Workflow

1. Read the issue and comments, vault instructions, relevant MOCs under `90_Index/`, and nearby existing pages.
2. Read the source end to end with `wiki_read_source`. Do not edit or relocate it.
3. Write a first-pass summary or extract under `20_Notes/`. Preserve exact quotes only when precision matters and distinguish quotation from interpretation.
4. Promote only reusable, well-supported material:
   - live project context to `30_Projects/`
   - durable concepts to `40_Knowledge/`
   - explicit choices and rationale to `50_Decisions/`
   - repeatable procedures to `60_Workflows/`
5. Add `sources` frontmatter or nearby source links, and connect related pages with title-oriented Obsidian wikilinks. Path-qualify ambiguous titles.
6. When a new source conflicts with an existing claim, preserve both and annotate the conflict with links; do not silently replace history.
7. Update only the relevant MOCs under `90_Index/` when discovery paths change.
8. Post a Paperclip result comment listing the preserved source, created/updated pages, contradictions, and `필요한 데이터`; then update issue status.

## Verification

- [ ] The original source under `10_Sources/` is unchanged.
- [ ] Every substantive addition is traceable to source evidence.
- [ ] Output paths match their lifecycle roles.
- [ ] Obsidian wikilinks resolve or are explicitly reported as ambiguous/missing.
- [ ] Relevant MOCs include new navigation entries.
- [ ] The Paperclip comment includes `필요한 데이터` or says none.

## Tools

`wiki_list_sources`, `wiki_read_source`, `wiki_search`, `wiki_read_page`, `wiki_write_page`, `wiki_update_index`. Always include the operation issue's `wikiId` and `spaceSlug`.
