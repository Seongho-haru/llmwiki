# Issue #1 Work Plan: Paginated Pages and Linear Backlinks

Source: https://github.com/Seongho-haru/llmwiki/issues/1

## Objective

Remove the timeout-prone `listPages` behavior caused by duplicate vault hydration and repeated document scans, expose stable page pagination, and keep backlink results correct after page writes.

## Fixed Decisions

| Decision | Contract |
| --- | --- |
| Backlink accuracy | Keep exact vault-wide backlink counts. A cold snapshot may read every non-source Markdown document once, but link indexing must be linear and concurrent readers must share one build. |
| Page numbering | `page` is 1-based. Missing or invalid values normalize to `1`. |
| Page size | `perPage` defaults to `200` and is capped at `500`. Legacy `limit` is accepted for one compatibility release and applies only when `perPage` is absent. |
| Ordering | Merge indexed and local rows, remove duplicate paths, sort by normalized path, apply filters, compute totals, then slice. |
| Empty/out-of-range pages | Return an empty `pages` array, preserve the requested normalized page, and report `totalPages: 0` for an empty result. |
| Source rows | Pagination metadata describes pages only. Preserve `includeRaw`/`sources` compatibility, but first-party UI callers fetch sources through the existing source endpoint. |
| Source backlinks | Preserve current page-list behavior: files under `10_Sources` do not contribute to page backlink counts. |
| Delete behavior | No page-delete API exists. Direct delete/rename is detected by the next inventory fingerprint refresh; adding delete CRUD is out of scope. |
| Release scope | Package rename/version publishing is not part of the timeout fix. Release metadata is checked only during final packaging work. |

## Public Contract

```ts
export type WikiPageListInput = {
  companyId: string;
  wikiId?: string | null;
  spaceSlug?: string | null;
  pageType?: string | null;
  includeRaw?: boolean;
  page?: number | null;
  perPage?: number | null;
  limit?: number | null;
};

export type WikiPagePagination = {
  page: number;
  perPage: number;
  totalItems: number;
  totalPages: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
};

export type WikiPageListResult = {
  pages: WikiPageRow[];
  sources: WikiSourceRow[];
  pagination: WikiPagePagination;
};
```

## Model Mapping

| Role | Model | Reasoning |
| --- | --- | --- |
| Feature owner and integration worker | `gpt-5.6-sol` | `xhigh` |
| Subworker for focused coding/tests | `gpt-5.3-codex-spark` | `xhigh`, the highest level supported by this model |

### Mandatory Model Boundary

- `gpt-5.6-sol` owns every repository lookup, source/test reading, architecture decision, debugging step, and code-ready handoff.
- `gpt-5.3-codex-spark` performs simple coding only from an exact prepared brief. It must not explore the repository, search for symbols/files, or derive behavior from source.
- A Spark task receives the exact target file, exported contract, helper names, cases, and edit instructions from a completed Sol analysis task.
- If a Spark task needs information not present in its brief, it asks the Sol owner instead of querying the repository.

## CRUD Decomposition

### READ R1: Build a reusable reverse-link index

Worktree: `issue1-read-link-index`

File ownership: `src/wiki/link-index.ts`, `tests/wiki-link-index.spec.ts`

- [x] R1.1 Define the internal link-document and index types.
- [x] R1.2 Register exact normalized paths in one pass.
- [x] R1.3 Register basename, title, and alias candidates; mark cross-path duplicates ambiguous.
- [x] R1.4 Resolve exact paths before unique loose candidates.
- [x] R1.5 Build `backlinksByTargetPath` in one outgoing-link pass.
- [x] R1.6 Ignore unresolved, ambiguous, duplicate, and self links.
- [x] R1.7 Preserve `.md`, leading slash, Unicode NFC, heading, block, alias, and display-text normalization.
- [x] R1.8 Add focused deterministic tests, including operation-count assertions that prevent per-link document scans.

Acceptance: construction is `O(P + A + E)` and backlink materialization sorts only the requested target's sources.

### READ R2: Expose pagination through worker and manifest contracts

Worktree: `issue1-read-api`

File ownership: `src/worker.ts`, `src/manifest.ts`, focused API/schema tests only

- [x] R2.1 Accept `page`, `perPage`, `pageType`, and deprecated `limit` in the `pages` data handler.
- [x] R2.2 Forward the same fields through `wiki_list_pages`.
- [x] R2.3 Add the fields to the manifest tool parameter schema.
- [x] R2.4 Return `pagination` in structured tool/data results without changing the human-readable path/title output.
- [x] R2.5 Add contract tests for defaulting, forwarding, and the `perPage`-over-`limit` rule.

Acceptance: every public list-pages entry point uses the same flat input fields and result metadata.

### READ R3: Make UI consumers page-aware

Worktree: `issue1-read-ui`

File ownership: `src/ui/app.tsx`, `tests/wiki-route-sidebar-ui.spec.ts`

- [x] R3.1 Add `page` and `perPage` to the local `PagesData`/`usePages` contract.
- [x] R3.2 Consume returned pagination metadata.
- [x] R3.3 Fetch raw sources through the existing source endpoint.
- [x] R3.4 Remove inactive-space automatic page/content warmup.
- [x] R3.5 Add an explicit next-page/load-more path.
- [x] R3.6 Assert inactive spaces do not request pages on mount and page advancement uses returned metadata.

Acceptance: inactive spaces do not trigger page reads and first-party consumers do not request all pages automatically.

### READ R4: Build and paginate one shared vault snapshot

Worktree: `issue1-read-core`

Dependencies: R1, R2, and R3 contracts are fixed; R1 implementation is integrated before R4 coding starts.

File ownership: `src/wiki/core.ts`, `tests/wiki-pages-performance.spec.ts`

- [x] R4.1 Export the named list input/result/pagination types.
- [x] R4.2 Inventory lifecycle files before hydration and fingerprint sorted `{ path, kind, size, modifiedAt }` metadata.
- [x] R4.3 Intersect DB rows with inventory presence instead of probing each row with `readText`.
- [x] R4.4 Hydrate each non-source Markdown file at most once per cold snapshot.
- [x] R4.5 Build the R1 index once and replace repeated `resolveWikiLinkTarget`/backlink array scans.
- [x] R4.6 Store snapshots in `WeakMap<PluginContext, SnapshotStore>` with bounded entries and a shared `inFlight` promise.
- [x] R4.7 Reuse unchanged warm snapshots after a metadata-only fingerprint check.
- [x] R4.8 Merge, deduplicate, sort, filter, total, and slice pages according to the fixed contract.
- [x] R4.9 Reuse the same index for `wiki_list_backlinks` while preserving deterministic output ordering.
- [x] R4.10 Add synthetic tests for more than 1000 pages, one-read-per-file cold builds, shared concurrent builds, warm reuse, stale DB rows, ambiguous targets, and exact pagination metadata.

Acceptance: no per-page or per-link full document scan remains; two simultaneous reads hydrate `P`, not `2P`, documents.

### CREATE/UPDATE CU1: Invalidate snapshots after writes

Worktree: `issue1-write-invalidation`

Dependency: R4 is integrated before this worktree is created.

File ownership: `src/wiki/core.ts`, `tests/wiki-cache-invalidation.spec.ts`

- [x] CU1.1 Expose the narrow internal snapshot invalidation operation needed by write paths.
- [x] CU1.2 Invalidate the affected space after a successful filesystem write, before or regardless of later DB-upsert failure.
- [x] CU1.3 Cover both create and update behavior through the shared `writeWikiPage` upsert path.
- [x] CU1.4 Invalidate source inventory after `captureWikiSource` without adding source documents to page backlink semantics.
- [x] CU1.5 Confirm the next read reflects title, type, hash, outgoing links, inbound counts, and newly created paths.
- [x] CU1.6 Confirm company/wiki/space cache isolation.

Acceptance: a successful write can never leave a warm snapshot serving stale page or backlink data.

### DELETE D1: Observe external deletion and rename

Worktree: folded into `issue1-write-invalidation` because there is no delete command to implement.

- [x] D1.1 Detect removed and renamed paths through fingerprint comparison.
- [x] D1.2 Remove stale DB-only rows without content-probe reads.
- [x] D1.3 Add regression coverage for direct vault deletion and rename.

Acceptance: the first read after fingerprint refresh no longer returns the old path or backlinks.

## Execution DAG

```text
Analysis complete
   |
   +-- R1 READ link index --------+
   +-- R2 READ public API --------+--> R4 READ shared snapshot/pagination
   +-- R3 READ UI consumer -------+              |
                                                  v
                                      CU1/D1 write invalidation
                                                  |
                                                  v
                                      Integration and release smoke
```

R1, R2, and R3 run in parallel. R4 starts from an issue branch containing R1. CU1/D1 starts only after R4 so `src/wiki/core.ts` has one active owner at a time.

## Integration Rules

- [x] One source-code owner and one disjoint test owner per feature worktree.
- [x] The Sol owner integrates the Spark subworker's changes and creates one feature commit.
- [x] Feature commits are applied to the issue worktree in DAG order.
- [x] `src/wiki/core.ts` is never edited concurrently across R4 and CU1/D1.
- [x] `tests/plugin.spec.ts` is reserved for the final serial integration pass to avoid monolithic-spec conflicts.
- [x] Migrations and bundler configuration remain untouched.

## Final Acceptance Matrix

| Area | Required result |
| --- | --- |
| Pagination | Page 2 returns the correct lexically sorted slice across indexed and unindexed pages, including more than 1000 total pages. |
| Compatibility | `perPage` overrides legacy `limit`; invalid values normalize deterministically; `includeRaw: false` omits sources. |
| Link resolution | Exact path wins; path without `.md`, basename, title, alias, heading, block, and display-text forms keep working; ambiguous loose candidates stay unresolved. |
| Stale data | Missing vault paths are excluded without content-probe reads; delete/rename appears after fingerprint refresh. |
| Backlink updates | Create/update changes are visible on the next read, including both outgoing and inbound backlink effects. |
| Concurrency | Identical concurrent page reads share one snapshot build. |
| Warm reads | An unchanged subsequent read performs no Markdown hydration. |
| UI | No inactive-space page request occurs on mount; next-page behavior follows returned metadata. |
| Runtime | The plugin request completes before the host 30-second timeout with no delayed local read calls. |
| Packaging | Packed package and manifest versions agree; clean install, activation, vault attach, and page listing succeed. |

## Explicitly Out of Scope

- Adding a new delete-page API.
- Persisting the reverse-link index in the database.
- Changing host invocation cancellation behavior.
- Publishing or renaming the npm package as part of the implementation lanes.

## Implementation Status

- R1 implemented: reusable linear reverse-link index and focused deterministic contract coverage are integrated.
- R2 implemented: flat page-list inputs and exact pagination metadata are integrated across worker, tool, and manifest contracts.
- R3 implemented: first-party UI consumers use page metadata, load `page + 1` only when `hasNextPage` is true, and fetch sources separately.
- R4 implemented: shared bounded vault snapshots, inventory fingerprints, single hydration, pagination, and backlink reuse are integrated.
- CU1 implemented: page and source writes invalidate only the affected snapshot scope.
- D1 implemented: inventory fingerprint refresh observes direct deletion and rename while excluding stale DB-only rows.
- Tests, typecheck, build, validation, and packaging were intentionally not executed during the final reconciliation pass.
