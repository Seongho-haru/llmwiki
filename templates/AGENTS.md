# AGENTS.md — LLM Wiki v2 Vault Contract

This vault is an Obsidian knowledge base whose durable content moves through a fixed lifecycle. Preserve existing filenames, Korean titles, nested domain folders, frontmatter, and wikilinks unless the active Paperclip issue explicitly requires a change.

## Layout

```text
10_Sources/                 preserved originals and source snapshots
  Incoming/                 default landing area for new captures
20_Notes/                   first-pass summaries, extracts, and study notes
30_Projects/                current project context and execution state
40_Knowledge/               durable concepts, definitions, and domain knowledge
50_Decisions/               explicit decisions, rationale, alternatives, reversals
60_Workflows/               repeatable procedures and operating rules
90_Index/                   MOCs and navigation maps
```

The lifecycle roots are canonical. Do not create a parallel content tree. Existing vaults may add nested domain folders inside any lifecycle root.

## Non-negotiable rules

1. **Preserve sources.** Never use a maintainer page-write operation to edit, move, overwrite, or delete anything under `10_Sources/`. New external material enters through the dedicated capture flow and defaults to `10_Sources/Incoming/`.
2. **Write from evidence.** A substantive claim must be supported by material already in the vault, an allowed Paperclip text snapshot, or material explicitly supplied by the user. Do not fill gaps from model memory.
3. **Report missing evidence.** When the available material cannot support a requested conclusion, add a `필요한 데이터` section to the Paperclip result. Name the missing subject, the kind of source needed, and the vault files already checked. Leave the unsupported claim pending or TODO.
4. **Use Obsidian-native links.** Prefer title-oriented `[[Title]]`; use `[[path/Title]]` when needed to disambiguate and `[[Title|alias]]` when the sentence needs a different label. Preserve heading and block suffixes such as `[[Title#Section]]` and `[[Title#^block-id]]`.
5. **Maintain navigation.** When creating, moving, renaming, or materially reclassifying a page changes how it should be discovered, update the relevant MOC under `90_Index/`. Do not require one synthetic global index.
6. **Use Paperclip for operations.** The assigned Paperclip issue is the work order and audit record. Read its description and comments first, then post changed paths, evidence, `필요한 데이터`, and follow-up work in a result comment before updating status. Do not create a vault log solely to mirror issue activity.

## Classification

- Put source-derived first-pass notes and OCR/transcript extracts in `20_Notes/`.
- Put one project's current state in `30_Projects/<project>.md` or an existing nested project path. Rewrite current-state sections instead of accumulating a synthetic run diary.
- Promote reusable, source-backed concepts to `40_Knowledge/`.
- Record an explicit choice and its rationale in `50_Decisions/`.
- Record a repeatable procedure in `60_Workflows/`.
- Put navigation and MOCs in `90_Index/`.

Use lifecycle root plus frontmatter to infer page type. Preserve useful frontmatter fields and formatting; do not destructively normalize Markdown just to match a preferred template.

## Paperclip source mapping and asset gate

- Paperclip issue titles/descriptions, comment bodies, and document bodies may be captured as source snapshots under `10_Sources/Paperclip/`.
- Attachments/assets and work products are metadata-only. Never fetch `/api/assets/:id/content`, dereference work-product URLs, or treat linked artifact contents as source text.
- Project current-state synthesis belongs in `30_Projects/`; durable concepts in `40_Knowledge/`; decisions in `50_Decisions/`; repeatable procedures in `60_Workflows/`; navigation changes in the relevant `90_Index/` MOC.

## Completion checklist

- Source files remain byte-for-byte untouched except for dedicated capture creating a new file.
- Every substantive addition is traceable through a `sources` field, inline citation, or nearby source link.
- New links use valid Obsidian wikilink forms and ambiguous titles are path-qualified.
- Relevant MOCs reflect navigation changes.
- The Paperclip issue comment lists changed paths, evidence used, unresolved risks, and `필요한 데이터` (or explicitly says none).
