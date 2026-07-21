import { describe, expect, it } from "vitest";
import { createTestHarness } from "@paperclipai/plugin-sdk/testing";
import manifest from "../src/manifest.js";
import plugin from "../src/worker.js";
import type {
  WikiPageListInput,
  WikiPageListResult,
  WikiPagePagination,
} from "../src/wiki/core.js";

const COMPANY_ID = "11111111-1111-4111-8111-111111111111";
const WIKI_ID = "default";
const SPACE_SLUG = "default";

type ToolPageListResult = {
  content?: string;
  data?: WikiPageListResult;
};

const pageRows = [
  {
    path: "40_Knowledge/concept-alpha.md",
    title: "Concept Alpha",
    page_type: "concept",
    backlinks: [],
    source_refs: ["10_Sources/a.md"],
    content_hash: "hash-a",
    updated_at: "2026-01-01T00:00:00.000Z",
  },
  {
    path: "40_Knowledge/concept-beta.md",
    title: "Concept Beta",
    page_type: "concept",
    backlinks: [],
    source_refs: ["10_Sources/b.md"],
    content_hash: "hash-b",
    updated_at: "2026-01-01T00:00:01.000Z",
  },
  {
    path: "40_Knowledge/concept-gamma.md",
    title: "Concept Gamma",
    page_type: "concept",
    backlinks: [],
    source_refs: ["10_Sources/c.md"],
    content_hash: "hash-c",
    updated_at: "2026-01-01T00:00:02.000Z",
  },
  {
    path: "40_Knowledge/notes-delta.md",
    title: "Project Delta",
    page_type: "project",
    backlinks: [],
    source_refs: ["10_Sources/d.md"],
    content_hash: "hash-d",
    updated_at: "2026-01-01T00:00:03.000Z",
  },
  {
    path: "90_Index/index-main.md",
    title: "Main Index",
    page_type: "index",
    backlinks: [],
    source_refs: [],
    content_hash: "hash-e",
    updated_at: "2026-01-01T00:00:04.000Z",
  },
];

function mockListPagesDb(harness: ReturnType<typeof createTestHarness>) {
  const modifiedAt = "2026-01-01T00:00:00.000Z";
  const files = new Map([
    ...pageRows.map((row) => [row.path, `# ${row.title}\n`] as const),
    ["10_Sources/raw.md", "# Raw source\n"] as const,
  ]);
  harness.ctx.localFolders.readText = async (_companyId, _folderKey, relativePath) => {
    const contents = files.get(relativePath);
    if (contents == null) throw new Error(`missing ${relativePath}`);
    return contents;
  };
  harness.ctx.localFolders.list = async (_companyId, folderKey, options) => {
    const relativePath = options?.relativePath ?? "";
    const entries = [...files.entries()]
      .filter(([path]) => path.startsWith(`${relativePath}/`))
      .map(([path, contents]) => ({
        path,
        name: path.split("/").at(-1) ?? path,
        kind: "file" as const,
        size: contents.length,
        modifiedAt,
      }));
    return { folderKey, relativePath: relativePath || null, truncated: false, entries };
  };

  const originalQuery = harness.ctx.db.query.bind(harness.ctx.db);
  harness.ctx.db.query = async <T>(sql: string, params?: unknown[]) => {
    harness.dbQueries.push({ sql, params });
    if (sql.includes("COUNT") && sql.includes("wiki_pages")) {
      return [{ total: pageRows.length }] as T[];
    }
    if (sql.includes("wiki_pages")) {
      return [...pageRows] as T[];
    }
    return originalQuery<T>(sql, params);
  };
}

function extractPagination(value: unknown): WikiPagePagination | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const asRecord = value as { data?: { pagination?: unknown }; pagination?: unknown };
  if (typeof asRecord.data?.pagination === "object" && asRecord.data.pagination != null) {
    return asRecord.data.pagination as WikiPagePagination;
  }
  if (typeof asRecord.pagination === "object" && asRecord.pagination != null) {
    return asRecord.pagination as WikiPagePagination;
  }
  return undefined;
}

describe("wiki pages API contract", () => {
  it("declares the flat page-list inputs in the tool schema", () => {
    const parametersSchema = manifest.tools?.find((tool) => tool.name === "wiki_list_pages")?.parametersSchema as {
      properties?: Record<string, unknown>;
    } | undefined;

    expect(parametersSchema?.properties).toMatchObject({
      page: { type: "number" },
      perPage: { type: "number" },
      pageType: { type: "string" },
      includeRaw: { type: "boolean" },
      limit: { type: "number", deprecated: true },
    });
  });

  it("forwards page, perPage, pageType, and includeRaw through pages data and tool handlers", async () => {
    const harness = createTestHarness({ manifest });
    mockListPagesDb(harness);
    await plugin.definition.setup(harness.ctx);

    const input = {
      companyId: COMPANY_ID,
      wikiId: WIKI_ID,
      spaceSlug: SPACE_SLUG,
      page: 2,
      perPage: 2,
      pageType: "concept",
      includeRaw: true,
      limit: 10,
    } satisfies WikiPageListInput;
    const workerResult = await harness.getData<WikiPageListResult>("pages", input);
    expect(workerResult.pages.map((page) => page.path)).toEqual(["40_Knowledge/concept-gamma.md"]);
    expect(workerResult.sources.map((source) => source.rawPath)).toEqual(["10_Sources/raw.md"]);
    expect(workerResult.pagination).toEqual({
      page: 2,
      perPage: 2,
      totalItems: 3,
      totalPages: 2,
      hasPreviousPage: true,
      hasNextPage: false,
    });

    const toolResult = await harness.executeTool<ToolPageListResult>("wiki_list_pages", input);
    expect(toolResult.content).toBe("40_Knowledge/concept-gamma.md - Concept Gamma");
    expect(toolResult.data?.pages.map((page) => page.path)).toEqual(["40_Knowledge/concept-gamma.md"]);
    expect(toolResult.data?.sources.map((source) => source.rawPath)).toEqual(["10_Sources/raw.md"]);
    expect(toolResult.data?.pagination).toEqual(workerResult.pagination);
  });

  it("defaults to page=1 and perPage fallbacks when paging params are omitted", async () => {
    const harness = createTestHarness({ manifest });
    mockListPagesDb(harness);
    await plugin.definition.setup(harness.ctx);

    const workerResult = await harness.getData<WikiPageListResult>("pages", {
      companyId: COMPANY_ID,
      wikiId: WIKI_ID,
      spaceSlug: SPACE_SLUG,
    });
    expect(extractPagination(workerResult)).toEqual({
      page: 1,
      perPage: 200,
      totalItems: 5,
      totalPages: 1,
      hasPreviousPage: false,
      hasNextPage: false,
    });

    const toolResult = await harness.executeTool<ToolPageListResult>("wiki_list_pages", {
      companyId: COMPANY_ID,
      wikiId: WIKI_ID,
      spaceSlug: SPACE_SLUG,
    });
    expect(extractPagination(toolResult)).toEqual(workerResult.pagination);
  });

  it("accepts deprecated `limit` for both worker and tool results", async () => {
    const harness = createTestHarness({ manifest });
    mockListPagesDb(harness);
    await plugin.definition.setup(harness.ctx);

    const workerResult = await harness.getData<WikiPageListResult>("pages", {
      companyId: COMPANY_ID,
      wikiId: WIKI_ID,
      spaceSlug: SPACE_SLUG,
      limit: 7,
    });
    expect(workerResult.pagination).toEqual({
      page: 1,
      perPage: 7,
      totalItems: 5,
      totalPages: 1,
      hasPreviousPage: false,
      hasNextPage: false,
    });

    const toolResult = await harness.executeTool<ToolPageListResult>("wiki_list_pages", {
      companyId: COMPANY_ID,
      wikiId: WIKI_ID,
      spaceSlug: SPACE_SLUG,
      limit: 9,
    });
    expect(extractPagination(toolResult)).toEqual({
      page: 1,
      perPage: 9,
      totalItems: 5,
      totalPages: 1,
      hasPreviousPage: false,
      hasNextPage: false,
    });
  });

  it("lets perPage take precedence over deprecated `limit` for worker and tool pagination", async () => {
    const harness = createTestHarness({ manifest });
    mockListPagesDb(harness);
    await plugin.definition.setup(harness.ctx);

    const workerResult = await harness.getData<WikiPageListResult>("pages", {
      companyId: COMPANY_ID,
      wikiId: WIKI_ID,
      spaceSlug: SPACE_SLUG,
      page: 3,
      perPage: 2,
      limit: 10,
    });
    expect(workerResult.pages.map((page) => page.path)).toEqual(["90_Index/index-main.md"]);
    expect(workerResult.pagination).toEqual({
      page: 3,
      perPage: 2,
      totalItems: 5,
      totalPages: 3,
      hasPreviousPage: true,
      hasNextPage: false,
    });

    const toolResult = await harness.executeTool<ToolPageListResult>("wiki_list_pages", {
      companyId: COMPANY_ID,
      wikiId: WIKI_ID,
      spaceSlug: SPACE_SLUG,
      page: 3,
      perPage: 2,
      limit: 10,
    });
    expect(toolResult.data?.pages.map((page) => page.path)).toEqual(["90_Index/index-main.md"]);
    expect(toolResult.data?.pagination).toEqual(workerResult.pagination);
  });

  it("returns pagination metadata in both worker and tool results", async () => {
    const harness = createTestHarness({ manifest });
    mockListPagesDb(harness);
    await plugin.definition.setup(harness.ctx);

    const workerResult = await harness.getData<WikiPageListResult>("pages", {
      companyId: COMPANY_ID,
      wikiId: WIKI_ID,
      spaceSlug: SPACE_SLUG,
      page: 2,
      perPage: 2,
    });
    const workerMetadata = extractPagination(workerResult);
    expect(workerMetadata).toEqual({
      page: 2,
      perPage: 2,
      totalItems: 5,
      totalPages: 3,
      hasPreviousPage: true,
      hasNextPage: true,
    });

    const toolResult = await harness.executeTool<ToolPageListResult>("wiki_list_pages", {
      companyId: COMPANY_ID,
      wikiId: WIKI_ID,
      spaceSlug: SPACE_SLUG,
      page: 2,
      perPage: 2,
    });
    const toolMetadata = extractPagination(toolResult);
    expect(toolMetadata).toEqual(workerMetadata);
  });
});
