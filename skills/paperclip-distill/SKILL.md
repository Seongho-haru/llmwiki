---
name: paperclip-distill
description: Use for Paperclip cursor-window, distill, or backfill operations; turn allowed text snapshots into source-backed project, knowledge, decision, workflow, and MOC updates.
---

# Paperclip Distill

Convert Paperclip control-plane text into durable LLM Wiki v2 knowledge. The operation issue is both work order and audit trail; do not manufacture a vault activity log.

## Destination and inputs

Paperclip-derived operations currently write only to the default wiki space. If `spaceSlug` is not `default`, comment on the mismatch and stop.

Inputs are a bounded Paperclip source bundle and its preserved snapshot metadata. Read every included issue title/description, comment body, and document body. Source snapshots belong under `10_Sources/Paperclip/` and remain immutable.

## Paperclip asset gate

- Allowed source text: issue titles/descriptions, comment bodies, and document bodies.
- Attachments/assets and work products are metadata-only.
- Never fetch `/api/assets/:id/content`.
- Never dereference a work-product URL, preview URL, artifact URL, or other linked destination.
- If required evidence exists only in gated content, report it under `필요한 데이터` instead of fetching it.

## Workflow

1. Read the source bundle, current relevant MOCs, and existing destination pages. Preserve accepted decisions and useful frontmatter.
2. Rewrite the project's current-state page at `30_Projects/<project>.md` (or its existing nested path) around stable sections: overview, current direction, meaningful changes, blockers/risks, next actions, and sources. One current-state page replaces append-only run diaries.
3. Promote reusable output only when evidence supports it:
   - concepts and durable facts to `40_Knowledge/`
   - explicit accepted, rejected, superseded, or reversed choices to `50_Decisions/`
   - repeatable operational procedures to `60_Workflows/`
4. Cite readable Paperclip issue identifiers, comments, documents, and preserved source snapshots. Use Obsidian wikilinks between vault pages.
5. Update relevant `90_Index/` MOCs when new or reclassified pages change navigation.
6. Post a Paperclip result comment with source window, changed paths, evidence, warnings, and `필요한 데이터`; then update operation status.

## Writing standards

- Group work by concept, decision, workstream, blocker, and next action.
- Do not dump UUIDs, cursor hashes, run ids, status counts, or one line per issue into narrative pages.
- Do not invent project purpose, rationale, owners, dates, or conclusions missing from the bundle.
- When new evidence reverses an older decision, preserve the older decision and link the superseding decision.
- If a source window is clipped, low-signal, or stale, say so and request review instead of overstating confidence.

## 필요한 데이터

When the bundle cannot support a requested statement, include:

- 부족한 주제
- 필요한 원본 유형 or Paperclip text scope
- 현재 확인한 source snapshots and vault pages
- blocked destination page or section

## Verification

- [ ] `10_Sources/Paperclip/` snapshots are unchanged.
- [ ] Project current state is in `30_Projects/`, not a date-ledger or issue inventory.
- [ ] Knowledge, decisions, and workflows are separated into their lifecycle roots.
- [ ] Every substantive claim is source-backed.
- [ ] Relevant MOCs are updated with valid Obsidian links.
- [ ] Asset/work-product content was not fetched or dereferenced.
- [ ] The Paperclip issue contains changed paths, warnings, and `필요한 데이터` or says none.

## Tools

`wiki_search`, `wiki_read_page`, `wiki_write_page`, `wiki_list_pages`, `wiki_list_sources`, `wiki_read_source`, `wiki_update_index`. Always include `wikiId: "default"` and `spaceSlug: "default"`.
