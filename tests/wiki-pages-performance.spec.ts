import { describe, expect, it } from "vitest";
import { createTestHarness } from "@paperclipai/plugin-sdk/testing";
import manifest from "../src/manifest.js";
import plugin from "../src/worker.js";
import { listPages } from "../src/wiki/core.js";

const COMPANY_ID = "11111111-1111-4111-8111-111111111111";
const FIXED_TIME = "2026-01-01T00:00:00.000Z";

type MockPageRow = {
  path: string;
  title: string | null;
  page_type: string | null;
  backlinks: string[];
  source_refs: string[];
  content_hash: string;
  updated_at: string;
};

function makeIndexedPages(
  root: string,
  count: number,
  prefix: string,
  pageType: string,
): MockPageRow[] {
  return Array.from({ length: count }, (_, index) => {
    const name = `${prefix}-${String(index).padStart(4, "0")}`;
    const path = `${root}/${name}.md`;
    return {
      path,
      title: name,
      page_type: pageType,
      backlinks: [],
      source_refs: [],
      content_hash: `indexed-${path}`,
      updated_at: FIXED_TIME,
    };
  });
}

function makeLocalPages(root: string, count: number, prefix: string): Map<string, string> {
  const pages = new Map<string, string>();
  for (let index = 0; index < count; index += 1) {
    const name = `${prefix}-${String(index).padStart(4, "0")}`;
    pages.set(`${root}/${name}.md`, `# ${root}\n`);
  }
  return pages;
}

function setupHarness(options: {
  indexedRows?: MockPageRow[];
  localPages?: Map<string, string>;
}) {
  const harness = createTestHarness({ manifest });
  const localPages = options.localPages ?? new Map<string, string>();
  const indexedRows = [...(options.indexedRows ?? [])];
  const readTextCalls: string[] = [];
  const listCalls: string[] = [];

  harness.ctx.localFolders.readText = async (_companyId, _folderKey, relativePath) => {
    readTextCalls.push(relativePath);
    const contents = localPages.get(relativePath);
    if (contents == null) throw new Error(`missing ${relativePath}`);
    return contents;
  };

  harness.ctx.localFolders.list = async (_companyId, _folderKey, options) => {
    const relativePath = options?.relativePath ?? "";
    listCalls.push(relativePath);
    const prefix = relativePath.length > 0 ? `${relativePath}/` : "";
    const entries = new Map<string, { path: string; name: string; kind: "file" | "directory"; size: number | null; modifiedAt: string }>();

    for (const [path, contents] of localPages) {
      if (prefix && !path.startsWith(prefix)) continue;
      if (!prefix && path.startsWith("/")) continue;
      const remainder = prefix ? path.slice(prefix.length) : path;
      if (!remainder) continue;
      const [name] = remainder.split("/");
      if (!name) continue;

      const childPath = prefix ? `${relativePath}/${name}` : name;
      const directory = remainder.includes("/");
      if (!entries.has(childPath)) {
        entries.set(childPath, {
          path: childPath,
          name,
          kind: directory ? "directory" : "file",
          size: directory ? null : contents.length,
          modifiedAt: FIXED_TIME,
        });
      }
    }

    return {
      folderKey: _folderKey,
      relativePath: relativePath || null,
      truncated: false,
      entries: [...entries.values()],
    };
  };

  const originalQuery = harness.ctx.db.query.bind(harness.ctx.db);
  harness.ctx.db.query = async <T,>(sql: string, params?: unknown[]) => {
    if (sql.includes("wiki_pages")) {
      return indexedRows
        .slice()
        .sort((left, right) => left.path.localeCompare(right.path)) as T[];
    }

    if (sql.includes("wiki_sources")) {
      return [] as T[];
    }

    return originalQuery<T>(sql, params);
  };

  return {
    harness,
    readTextCalls,
    listCalls,
  };
}

type PageListPayload = {
  pages: Array<{
    path: string;
    title: string | null;
    pageType: string | null;
    backlinkCount: number;
    sourceCount: number;
    contentHash: string | null;
    updatedAt: string;
  }>;
  sources: Array<{
    rawPath: string;
    title: string | null;
    sourceType: string;
    url: string | null;
    status: string;
    createdAt: string;
  }>;
  pagination: {
    page: number;
    perPage: number;
    totalItems: number;
    totalPages: number;
    hasPreviousPage: boolean;
    hasNextPage: boolean;
  };
};

type BacklinkPayload = {
  backlinks: Array<{ path: string; title: string | null }>;
};

describe("wiki pages performance", () => {
  it("merges indexed and unindexed pages deterministically above 1000 total", async () => {
    const indexedRows = [
      ...makeIndexedPages("20_Notes", 600, "indexed-note", "note"),
    ];
    const localPages = new Map([
      ...indexedRows.map((row) => [row.path, `# ${row.title}\n`] as const),
      ...makeLocalPages("40_Knowledge", 600, "unindexed-knowledge"),
    ]);

    const { harness, readTextCalls } = setupHarness({
      indexedRows,
      localPages,
    });
    await plugin.definition.setup(harness.ctx);

    const first = await listPages(harness.ctx, {
      companyId: COMPANY_ID,
      page: 1,
      perPage: 500,
    });
    const second = await listPages(harness.ctx, {
      companyId: COMPANY_ID,
      page: 2,
      perPage: 500,
    });
    const third = await listPages(harness.ctx, {
      companyId: COMPANY_ID,
      page: 3,
      perPage: 500,
    });
    const allPages = [...first.pages, ...second.pages, ...third.pages];

    expect([first.pages.length, second.pages.length, third.pages.length]).toEqual([500, 500, 200]);
    expect(allPages[0]?.path).toBe("20_Notes/indexed-note-0000.md");
    expect(allPages.at(-1)?.path).toBe("40_Knowledge/unindexed-knowledge-0599.md");
    expect(first.pagination).toEqual({
      page: 1,
      perPage: 500,
      totalItems: 1200,
      totalPages: 3,
      hasPreviousPage: false,
      hasNextPage: true,
    });
    expect(third.pagination).toEqual({
      page: 3,
      perPage: 500,
      totalItems: 1200,
      totalPages: 3,
      hasPreviousPage: true,
      hasNextPage: false,
    });
    expect(readTextCalls).toHaveLength(1200);
    expect(new Set(readTextCalls).size).toBe(1200);
  });

  it("applies exact pagination and pageType filtering", async () => {
    const indexedRows = [
      ...makeIndexedPages("20_Notes", 5, "indexed-note", "note"),
      ...makeIndexedPages("40_Knowledge", 6, "indexed-knowledge", "knowledge"),
    ];
    const localPages = new Map([
      ...indexedRows.map((row) => [row.path, `# ${row.title}\n`] as const),
      ...makeLocalPages("50_Decisions", 5, "local-decision"),
      ...makeLocalPages("40_Knowledge", 5, "local-knowledge"),
    ]);

    const { harness } = setupHarness({ indexedRows, localPages });
    await plugin.definition.setup(harness.ctx);

    const result = await listPages(harness.ctx, {
      companyId: COMPANY_ID,
      pageType: "knowledge",
      page: 2,
      perPage: 4,
      limit: 10,
    });

    expect(result.pages).toHaveLength(4);
    expect(result.pages.every((page) => page.pageType === "knowledge")).toBe(true);
    expect(result.pages.map((page) => page.path)).toEqual([
      "40_Knowledge/indexed-knowledge-0004.md",
      "40_Knowledge/indexed-knowledge-0005.md",
      "40_Knowledge/local-knowledge-0000.md",
      "40_Knowledge/local-knowledge-0001.md",
    ]);
    expect(result.pagination).toEqual({
      page: 2,
      perPage: 4,
      totalItems: 11,
      totalPages: 3,
      hasPreviousPage: true,
      hasNextPage: true,
    });
  });

  it("removes stale DB rows without markdown content probes", async () => {
    const indexedRows = [
      ...makeIndexedPages("20_Notes", 1, "active", "note"),
      {
        ...makeIndexedPages("20_Notes", 1, "stale", "note")[0]!,
        path: "20_Notes/stale-missing.md",
      },
    ];
    const localPages = new Map(
      [
        ...Array.from(makeLocalPages("20_Notes", 2, "local")),
        ["20_Notes/active.md", "# Local Active\n"],
        ["20_Notes/active-0000.md", "# Indexed Active\n"],
      ],
    );

    const { harness, readTextCalls } = setupHarness({
      indexedRows,
      localPages,
    });
    await plugin.definition.setup(harness.ctx);

    const result = await harness.getData<PageListPayload>("pages", {
      companyId: COMPANY_ID,
      limit: 10,
    });

    expect(result.pages.some((page) => page.path === "20_Notes/stale-missing.md")).toBe(false);
    expect(result.pages.map((page) => page.path)).toEqual(
      [
        "20_Notes/active.md",
        "20_Notes/active-0000.md",
        ...Array.from(makeLocalPages("20_Notes", 2, "local")).map(([path]) => path),
      ].sort((left, right) => left.localeCompare(right)),
    );
    expect(readTextCalls).not.toContain("20_Notes/stale-missing.md");
  });

  it("reads each Markdown file once on a cold build", async () => {
    const localPages = makeLocalPages("30_Projects", 50, "cold-build");
    const { harness, readTextCalls } = setupHarness({ localPages });
    await plugin.definition.setup(harness.ctx);

    const result = await harness.getData<PageListPayload>("pages", {
      companyId: COMPANY_ID,
      limit: 100,
    });

    expect(result.pages).toHaveLength(50);
    expect(readTextCalls).toHaveLength(50);
    expect(new Set(readTextCalls).size).toBe(50);
  });

  it("shares one build across concurrent identical reads", async () => {
    const localPages = makeLocalPages("40_Knowledge", 80, "shared-read");
    const { harness, readTextCalls } = setupHarness({ localPages });
    await plugin.definition.setup(harness.ctx);

    const [first, second] = await Promise.all([
      harness.getData<PageListPayload>("pages", { companyId: COMPANY_ID, limit: 120 }),
      harness.getData<PageListPayload>("pages", { companyId: COMPANY_ID, limit: 120 }),
    ]);

    expect(first.pages).toEqual(second.pages);
    expect(readTextCalls).toHaveLength(80);
  });

  it("reuses warm builds on unchanged sequential reads", async () => {
    const localPages = makeLocalPages("90_Index", 40, "warm-read");
    const { harness, readTextCalls } = setupHarness({ localPages });
    await plugin.definition.setup(harness.ctx);

    await harness.getData<PageListPayload>("pages", {
      companyId: COMPANY_ID,
      limit: 80,
    });
    const firstRunReads = readTextCalls.length;

    await harness.getData<PageListPayload>("pages", {
      companyId: COMPANY_ID,
      limit: 80,
    });

    expect(firstRunReads).toBe(40);
    expect(readTextCalls).toHaveLength(40);
  });

  it("refreshes the snapshot when inventory metadata changes", async () => {
    const path = "40_Knowledge/refreshable.md";
    const localPages = new Map<string, string>([[path, "# Before\n"]]);
    const { harness, readTextCalls } = setupHarness({ localPages });
    await plugin.definition.setup(harness.ctx);

    const before = await harness.getData<PageListPayload>("pages", {
      companyId: COMPANY_ID,
    });
    localPages.set(path, "# After metadata refresh\n");
    const after = await harness.getData<PageListPayload>("pages", {
      companyId: COMPANY_ID,
    });

    expect(before.pages[0]?.title).toBe("Before");
    expect(after.pages[0]?.title).toBe("After metadata refresh");
    expect(readTextCalls).toEqual([path, path]);
  });

  it("resolves exact backlinks and excludes ambiguous backlinks", async () => {
    const localPages = new Map<string, string>([
      ["40_Knowledge/exact-target.md", "# Exact target\n"],
      ["90_Index/ambiguous.md", "# Ambiguous target\n"],
      ["40_Knowledge/ambiguous.md", "# Ambiguous target\n"],
      ["20_Notes/source-exact.md", "See [[40_Knowledge/exact-target.md]] for reference."],
      ["20_Notes/source-ambiguous.md", "Check [[ambiguous]]."],
    ]);

    const { harness, readTextCalls } = setupHarness({ localPages });
    await plugin.definition.setup(harness.ctx);

    const exact = await harness.executeTool<{ data?: BacklinkPayload }>("wiki_list_backlinks", {
      companyId: COMPANY_ID,
      path: "40_Knowledge/exact-target.md",
    });
    const ambiguous = await harness.executeTool<{ data?: BacklinkPayload }>("wiki_list_backlinks", {
      companyId: COMPANY_ID,
      path: "40_Knowledge/ambiguous.md",
    });

    expect(exact.data?.backlinks?.map((row) => row.path)).toEqual(["20_Notes/source-exact.md"]);
    expect(ambiguous.data?.backlinks).toEqual([]);
    expect(readTextCalls).toHaveLength(5);
  });

  it("excludes 10_Sources links from page backlink counts", async () => {
    const localPages = new Map<string, string>([
      ["40_Knowledge/target.md", "# Target\n"],
      ["20_Notes/page-reference.md", "[[40_Knowledge/target.md]]\n"],
      ["10_Sources/source-reference.md", "[[40_Knowledge/target.md]]\n"],
    ]);
    const { harness, readTextCalls } = setupHarness({ localPages });
    await plugin.definition.setup(harness.ctx);

    const result = await harness.getData<PageListPayload>("pages", {
      companyId: COMPANY_ID,
    });

    expect(result.pages.find((page) => page.path === "40_Knowledge/target.md")?.backlinkCount).toBe(1);
    expect(readTextCalls).not.toContain("10_Sources/source-reference.md");
  });

  it("keeps includeRaw false so source rows are not surfaced", async () => {
    const localPages = new Map<string, string>([
      ["40_Knowledge/page.md", "# Knowledge page\n"],
      ["10_Sources/raw.md", "# Legacy raw source\n"],
    ]);

    const { harness, readTextCalls } = setupHarness({ localPages });
    await plugin.definition.setup(harness.ctx);

    const result = await harness.getData<PageListPayload>("pages", {
      companyId: COMPANY_ID,
    });

    expect(result.pages).toEqual([
      expect.objectContaining({
        path: "40_Knowledge/page.md",
      }),
    ]);
    expect(result.sources).toEqual([]);
    expect(readTextCalls).not.toContain("10_Sources/raw.md");
  });

  it("returns empty results for out-of-range pageType filter", async () => {
    const indexedRows = makeIndexedPages("20_Notes", 3, "note", "note");
    const localPages = makeLocalPages("20_Notes", 3, "note");
    const { harness } = setupHarness({ indexedRows, localPages });
    await plugin.definition.setup(harness.ctx);

    const result = await harness.getData<PageListPayload>("pages", {
      companyId: COMPANY_ID,
      pageType: "does-not-exist",
      limit: 20,
    });

    expect(result.pages).toEqual([]);
  });
});
