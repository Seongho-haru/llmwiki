import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { createTestHarness } from "@paperclipai/plugin-sdk/testing";
import manifest from "../src/manifest.js";
import plugin from "../src/worker.js";
import {
  captureWikiSource,
  listPages,
  writeWikiPage,
} from "../src/wiki/core.js";

// Inventory metadata is intentionally stable across content-only writes. That
// makes the write tests fail unless the scoped snapshot is explicitly evicted.

const COMPANY_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_COMPANY_ID = "99999999-9999-4999-8999-999999999999";
const FIXED_TIME = "2026-01-01T00:00:00.000Z";

type CompanyFiles = Map<string, Map<string, string>>;

type MockSpaceRow = {
  id: string;
  company_id: string;
  wiki_id: string;
  slug: string;
  display_name: string;
  space_type: string;
  folder_mode: string;
  root_folder_key: string;
  path_prefix: string | null;
  configured_root_path: string | null;
  access_scope: string;
  owner_user_id: string | null;
  owner_agent_id: string | null;
  team_key: string | null;
  settings: Record<string, unknown>;
  status: string;
  created_at: string | null;
  updated_at: string | null;
};

type BacklinkPayload = {
  backlinks: Array<{ path: string; title: string | null }>;
};

function sha256(contents: string): string {
  return createHash("sha256").update(contents, "utf8").digest("hex");
}

function filesFor(files: CompanyFiles, companyId: string): Map<string, string> {
  const existing = files.get(companyId);
  if (existing) return existing;
  const created = new Map<string, string>();
  files.set(companyId, created);
  return created;
}

function mockSpace(input: {
  id: string;
  companyId: string;
  wikiId: string;
  slug: string;
  pathPrefix: string;
}): MockSpaceRow {
  return {
    id: input.id,
    company_id: input.companyId,
    wiki_id: input.wikiId,
    slug: input.slug,
    display_name: input.slug,
    space_type: "local_folder",
    folder_mode: "managed_subfolder",
    root_folder_key: "wiki-root",
    path_prefix: input.pathPrefix,
    configured_root_path: null,
    access_scope: "shared",
    owner_user_id: null,
    owner_agent_id: null,
    team_key: null,
    settings: {},
    status: "active",
    created_at: null,
    updated_at: null,
  };
}

function spaceKey(companyId: string, wikiId: string, slug: string): string {
  return `${companyId}\u0000${wikiId}\u0000${slug}`;
}

function setupHarness(options: {
  files?: CompanyFiles;
  spaces?: MockSpaceRow[];
} = {}) {
  const harness = createTestHarness({ manifest });
  const files = options.files ?? new Map<string, Map<string, string>>();
  const spaces = new Map(
    (options.spaces ?? []).map((space) => [
      spaceKey(space.company_id, space.wiki_id, space.slug),
      space,
    ]),
  );
  const readTextCalls: Array<{ companyId: string; path: string }> = [];
  const listCalls: Array<{ companyId: string; path: string }> = [];

  harness.ctx.localFolders.readText = async (companyId, _folderKey, relativePath) => {
    readTextCalls.push({ companyId, path: relativePath });
    const contents = files.get(companyId)?.get(relativePath);
    if (contents == null) throw new Error(`missing ${companyId}:${relativePath}`);
    return contents;
  };

  harness.ctx.localFolders.writeTextAtomic = async (companyId, folderKey, relativePath, contents) => {
    filesFor(files, companyId).set(relativePath, contents);
    return harness.ctx.localFolders.status(companyId, folderKey);
  };

  harness.ctx.localFolders.list = async (companyId, folderKey, listOptions) => {
    const relativePath = listOptions?.relativePath ?? "";
    listCalls.push({ companyId, path: relativePath });
    const prefix = relativePath ? `${relativePath}/` : "";
    const entries = new Map<string, {
      path: string;
      name: string;
      kind: "file" | "directory";
      size: number | null;
      modifiedAt: string;
    }>();

    for (const [path] of files.get(companyId) ?? []) {
      if (prefix && !path.startsWith(prefix)) continue;
      const remainder = prefix ? path.slice(prefix.length) : path;
      if (!remainder) continue;
      const [name] = remainder.split("/");
      if (!name) continue;

      const childPath = prefix ? `${relativePath}/${name}` : name;
      const isDirectory = remainder.includes("/");
      if (!entries.has(childPath)) {
        entries.set(childPath, {
          path: childPath,
          name,
          kind: isDirectory ? "directory" : "file",
          // Deliberately do not expose content length. Same-path content writes
          // must be observed because writeWikiPage invalidates the snapshot.
          size: isDirectory ? null : 1,
          modifiedAt: FIXED_TIME,
        });
      }
    }

    return {
      folderKey,
      relativePath: relativePath || null,
      truncated: false,
      entries: [...entries.values()],
    };
  };

  const originalQuery = harness.ctx.db.query.bind(harness.ctx.db);
  harness.ctx.db.query = async <T,>(sql: string, params?: unknown[]) => {
    const requestedSlug = typeof params?.[2] === "string" ? params[2] : null;
    if (sql.includes("wiki_spaces") && requestedSlug) {
      const row = spaces.get(spaceKey(String(params?.[0]), String(params?.[1]), requestedSlug));
      return (row ? [row] : []) as T[];
    }
    if (sql.includes("wiki_pages") || sql.includes("wiki_sources")) {
      return [] as T[];
    }
    return originalQuery<T>(sql, params);
  };

  return { harness, files, readTextCalls, listCalls };
}

describe("local wiki snapshot invalidation", () => {
  it("refreshes a warm snapshot after page creation and same-inventory page update", async () => {
    const files: CompanyFiles = new Map([
      [COMPANY_ID, new Map([
        ["20_Notes/existing.md", "# Old\n"],
      ])],
    ]);
    const { harness, readTextCalls } = setupHarness({ files });
    await plugin.definition.setup(harness.ctx);

    const before = await listPages(harness.ctx, { companyId: COMPANY_ID });
    expect(before.pages.map((page) => [page.path, page.title])).toEqual([
      ["20_Notes/existing.md", "Old"],
    ]);

    await writeWikiPage(harness.ctx, {
      companyId: COMPANY_ID,
      path: "20_Notes/created.md",
      contents: "# New\n",
    });
    readTextCalls.length = 0;

    const afterCreate = await listPages(harness.ctx, { companyId: COMPANY_ID });
    expect(afterCreate.pages.map((page) => [page.path, page.title])).toEqual([
      ["20_Notes/created.md", "New"],
      ["20_Notes/existing.md", "Old"],
    ]);
    expect(readTextCalls.map((call) => call.path).sort()).toEqual([
      "20_Notes/created.md",
      "20_Notes/existing.md",
    ]);

    await writeWikiPage(harness.ctx, {
      companyId: COMPANY_ID,
      path: "20_Notes/existing.md",
      // Same byte length and fixed mocked inventory metadata: only explicit
      // invalidation can make the next read observe this title.
      contents: "# New\n",
    });
    readTextCalls.length = 0;

    const afterUpdate = await listPages(harness.ctx, { companyId: COMPANY_ID });
    expect(afterUpdate.pages.find((page) => page.path === "20_Notes/existing.md")?.title).toBe("New");
    expect(readTextCalls).toHaveLength(2);
  });

  it("keeps the filesystem write visible when the following page metadata upsert fails", async () => {
    const path = "40_Knowledge/db-failure.md";
    const beforeContents = "# Before\n";
    const afterContents = "# After!\n";
    expect(Buffer.byteLength(beforeContents)).toBe(Buffer.byteLength(afterContents));

    const files: CompanyFiles = new Map([
      [COMPANY_ID, new Map([[path, beforeContents]])],
    ]);
    const { harness, readTextCalls } = setupHarness({ files });
    await plugin.definition.setup(harness.ctx);
    await listPages(harness.ctx, { companyId: COMPANY_ID });

    const originalExecute = harness.ctx.db.execute.bind(harness.ctx.db);
    harness.ctx.db.execute = async (sql, params) => {
      if (sql.includes("wiki_pages")) throw new Error("forced wiki_pages upsert failure");
      return originalExecute(sql, params);
    };

    await expect(writeWikiPage(harness.ctx, {
      companyId: COMPANY_ID,
      path,
      contents: afterContents,
    })).rejects.toThrow("forced wiki_pages upsert failure");

    expect(filesFor(files, COMPANY_ID).get(path)).toBe(afterContents);
    readTextCalls.length = 0;
    const afterFailure = await listPages(harness.ctx, { companyId: COMPANY_ID });
    expect(afterFailure.pages).toEqual([
      expect.objectContaining({
        path,
        title: "After!",
        contentHash: sha256(afterContents),
      }),
    ]);
    expect(readTextCalls.map((call) => call.path)).toEqual([path]);
  });

  it("refreshes the cached inventory after captureWikiSource creates a source", async () => {
    const pagePath = "40_Knowledge/page.md";
    const sourcePath = "10_Sources/Incoming/captured.md";
    const files: CompanyFiles = new Map([
      [COMPANY_ID, new Map([[pagePath, "# Page\n"]])],
    ]);
    const { harness, readTextCalls } = setupHarness({ files });
    await plugin.definition.setup(harness.ctx);

    const before = await listPages(harness.ctx, {
      companyId: COMPANY_ID,
      includeRaw: true,
    });
    expect(before.sources).toEqual([]);

    const captured = await captureWikiSource(harness.ctx, {
      companyId: COMPANY_ID,
      title: "Captured",
      rawPath: sourcePath,
      contents: "# Captured source\n",
    });
    expect(captured).toMatchObject({ rawPath: sourcePath, preserved: false });
    expect(filesFor(files, COMPANY_ID).get(sourcePath)).toBe("# Captured source\n");

    readTextCalls.length = 0;
    const after = await listPages(harness.ctx, {
      companyId: COMPANY_ID,
      includeRaw: true,
    });
    expect(after.sources).toEqual([
      expect.objectContaining({ rawPath: sourcePath, status: "present" }),
    ]);
    expect(readTextCalls.map((call) => call.path)).toEqual([pagePath]);
  });

  it("uses the inventory fingerprint to refresh direct filesystem deletes and renames", async () => {
    const deletedPath = "40_Knowledge/deleted.md";
    const originalPath = "20_Notes/rename-me.md";
    const renamedPath = "20_Notes/renamed.md";
    const reference = "See [[40_Knowledge/deleted]].\n";
    const files: CompanyFiles = new Map([
      [COMPANY_ID, new Map([
        [deletedPath, "# Deleted\n"],
        [originalPath, reference],
      ])],
    ]);
    const { harness, readTextCalls } = setupHarness({ files });
    await plugin.definition.setup(harness.ctx);

    const before = await listPages(harness.ctx, { companyId: COMPANY_ID });
    expect(before.pages.map((page) => page.path)).toEqual([originalPath, deletedPath]);
    const initialBacklinks = await harness.executeTool<{ data?: BacklinkPayload }>("wiki_list_backlinks", {
      companyId: COMPANY_ID,
      path: deletedPath,
    });
    expect(initialBacklinks.data?.backlinks.map((row) => row.path)).toEqual([originalPath]);

    filesFor(files, COMPANY_ID).delete(deletedPath);
    readTextCalls.length = 0;
    const afterDelete = await listPages(harness.ctx, { companyId: COMPANY_ID });
    expect(afterDelete.pages.map((page) => page.path)).toEqual([originalPath]);
    expect(readTextCalls.map((call) => call.path)).toEqual([originalPath]);

    filesFor(files, COMPANY_ID).delete(originalPath);
    filesFor(files, COMPANY_ID).set(renamedPath, reference);
    readTextCalls.length = 0;
    const afterRename = await listPages(harness.ctx, { companyId: COMPANY_ID });
    expect(afterRename.pages.map((page) => page.path)).toEqual([renamedPath]);
    expect(readTextCalls.map((call) => call.path)).toEqual([renamedPath]);
  });

  it("refreshes title, type, hash, outgoing links, and inbound backlinks after same-size writes", async () => {
    const subjectAPath = "40_Knowledge/subject-a.md";
    const subjectBPath = "40_Knowledge/subject-b.md";
    const targetOldPath = "40_Knowledge/target-old.md";
    const targetNewPath = "40_Knowledge/target-new.md";
    const referrerPath = "20_Notes/referrer.md";
    const subjectBefore = [
      "---",
      "title: Alpha",
      "type: fact",
      "---",
      "# Alpha",
      "",
      "[[40_Knowledge/target-old]]",
      "",
    ].join("\n");
    const subjectAfter = [
      "---",
      "title: Bravo",
      "type: note",
      "---",
      "# Bravo",
      "",
      "[[40_Knowledge/target-new]]",
      "",
    ].join("\n");
    const referrerBefore = "[[40_Knowledge/subject-a]]\n";
    const referrerAfter = "[[40_Knowledge/subject-b]]\n";
    expect(Buffer.byteLength(subjectBefore)).toBe(Buffer.byteLength(subjectAfter));
    expect(Buffer.byteLength(referrerBefore)).toBe(Buffer.byteLength(referrerAfter));

    const files: CompanyFiles = new Map([
      [COMPANY_ID, new Map([
        [subjectAPath, subjectBefore],
        [subjectBPath, "# Subject B\n"],
        [targetOldPath, "# Target Old\n"],
        [targetNewPath, "# Target New\n"],
        [referrerPath, referrerBefore],
      ])],
    ]);
    const { harness, readTextCalls } = setupHarness({ files });
    await plugin.definition.setup(harness.ctx);

    const before = await listPages(harness.ctx, { companyId: COMPANY_ID });
    expect(before.pages.find((page) => page.path === subjectAPath)).toEqual(
      expect.objectContaining({
        title: "Alpha",
        pageType: "fact",
        contentHash: sha256(subjectBefore),
        backlinkCount: 1,
      }),
    );
    expect(before.pages.find((page) => page.path === subjectBPath)?.backlinkCount).toBe(0);
    expect(before.pages.find((page) => page.path === targetOldPath)?.backlinkCount).toBe(1);
    expect(before.pages.find((page) => page.path === targetNewPath)?.backlinkCount).toBe(0);

    await writeWikiPage(harness.ctx, {
      companyId: COMPANY_ID,
      path: subjectAPath,
      contents: subjectAfter,
    });
    await writeWikiPage(harness.ctx, {
      companyId: COMPANY_ID,
      path: referrerPath,
      contents: referrerAfter,
    });

    readTextCalls.length = 0;
    const after = await listPages(harness.ctx, { companyId: COMPANY_ID });
    expect(after.pages.find((page) => page.path === subjectAPath)).toEqual(
      expect.objectContaining({
        title: "Bravo",
        pageType: "note",
        contentHash: sha256(subjectAfter),
        backlinkCount: 0,
      }),
    );
    expect(after.pages.find((page) => page.path === subjectBPath)?.backlinkCount).toBe(1);
    expect(after.pages.find((page) => page.path === targetOldPath)?.backlinkCount).toBe(0);
    expect(after.pages.find((page) => page.path === targetNewPath)?.backlinkCount).toBe(1);
    expect(readTextCalls).toHaveLength(5);

    const targetNewBacklinks = await harness.executeTool<{ data?: BacklinkPayload }>("wiki_list_backlinks", {
      companyId: COMPANY_ID,
      path: targetNewPath,
    });
    const subjectBBacklinks = await harness.executeTool<{ data?: BacklinkPayload }>("wiki_list_backlinks", {
      companyId: COMPANY_ID,
      path: subjectBPath,
    });
    expect(targetNewBacklinks.data?.backlinks.map((row) => row.path)).toEqual([subjectAPath]);
    expect(subjectBBacklinks.data?.backlinks.map((row) => row.path)).toEqual([referrerPath]);
    expect(readTextCalls).toHaveLength(5);
  });

  it("invalidates only the matching company, wiki, and space snapshot", async () => {
    const logicalPath = "40_Knowledge/scoped.md";
    const targetSpace = mockSpace({
      id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
      companyId: COMPANY_ID,
      wikiId: "wiki-a",
      slug: "research",
      pathPrefix: "spaces/target",
    });
    const otherCompanySpace = mockSpace({
      id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2",
      companyId: OTHER_COMPANY_ID,
      wikiId: "wiki-a",
      slug: "research",
      pathPrefix: "spaces/other-company",
    });
    const otherWikiSpace = mockSpace({
      id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3",
      companyId: COMPANY_ID,
      wikiId: "wiki-b",
      slug: "research",
      pathPrefix: "spaces/other-wiki",
    });
    const otherSpace = mockSpace({
      id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4",
      companyId: COMPANY_ID,
      wikiId: "wiki-a",
      slug: "operations",
      pathPrefix: "spaces/other-space",
    });
    const targetPhysicalPath = `${targetSpace.path_prefix}/${logicalPath}`;

    const files: CompanyFiles = new Map([
      [COMPANY_ID, new Map([
        [targetPhysicalPath, "# Target Old\n"],
        [`${otherWikiSpace.path_prefix}/${logicalPath}`, "# Wiki Stable\n"],
        [`${otherSpace.path_prefix}/${logicalPath}`, "# Space Stable\n"],
      ])],
      [OTHER_COMPANY_ID, new Map([
        [`${otherCompanySpace.path_prefix}/${logicalPath}`, "# Company Stable\n"],
      ])],
    ]);
    const { harness, readTextCalls } = setupHarness({
      files,
      spaces: [targetSpace, otherCompanySpace, otherWikiSpace, otherSpace],
    });
    await plugin.definition.setup(harness.ctx);

    const targetInput = {
      companyId: COMPANY_ID,
      wikiId: "wiki-a",
      spaceSlug: "research",
    };
    const otherCompanyInput = {
      companyId: OTHER_COMPANY_ID,
      wikiId: "wiki-a",
      spaceSlug: "research",
    };
    const otherWikiInput = {
      companyId: COMPANY_ID,
      wikiId: "wiki-b",
      spaceSlug: "research",
    };
    const otherSpaceInput = {
      companyId: COMPANY_ID,
      wikiId: "wiki-a",
      spaceSlug: "operations",
    };

    await listPages(harness.ctx, targetInput);
    await listPages(harness.ctx, otherCompanyInput);
    await listPages(harness.ctx, otherWikiInput);
    await listPages(harness.ctx, otherSpaceInput);

    await writeWikiPage(harness.ctx, {
      ...targetInput,
      path: logicalPath,
      contents: "# Target New\n",
    });
    readTextCalls.length = 0;

    const companyResult = await listPages(harness.ctx, otherCompanyInput);
    const wikiResult = await listPages(harness.ctx, otherWikiInput);
    const spaceResult = await listPages(harness.ctx, otherSpaceInput);
    const targetResult = await listPages(harness.ctx, targetInput);

    expect(companyResult.pages[0]?.title).toBe("Company Stable");
    expect(wikiResult.pages[0]?.title).toBe("Wiki Stable");
    expect(spaceResult.pages[0]?.title).toBe("Space Stable");
    expect(targetResult.pages[0]?.title).toBe("Target New");
    expect(readTextCalls).toEqual([
      { companyId: COMPANY_ID, path: targetPhysicalPath },
    ]);
  });
});
