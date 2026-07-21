import { describe, expect, it } from "vitest";
import {
  buildWikiLinkIndex,
  listWikiLinkIndexBacklinks,
  resolveWikiLinkIndexTarget,
  type WikiLinkDocument,
} from "../src/wiki/link-index.js";

function document(
  path: string,
  input: Partial<Omit<WikiLinkDocument, "path">> = {},
): WikiLinkDocument {
  return {
    path,
    title: input.title,
    aliases: input.aliases,
    links: input.links ?? [],
  };
}

describe("WikiLinkIndex", () => {
  it("prioritizes exact paths over ambiguous basename, title, and alias candidates", () => {
    const index = buildWikiLinkIndex([
      document("40_Knowledge/exact-match.md", {
        title: "Exact Match",
        aliases: ["Exact Alias"],
      }),
      document("30_Projects/exact-match.md", {
        title: "Exact Match",
        aliases: ["Exact Alias"],
      }),
    ]);

    expect(resolveWikiLinkIndexTarget(index, "40_Knowledge/exact-match.md")).toBe("40_Knowledge/exact-match.md");
    expect(resolveWikiLinkIndexTarget(index, "30_Projects/exact-match")).toBe("30_Projects/exact-match.md");
    expect(resolveWikiLinkIndexTarget(index, "exact-match")).toBeNull();
    expect(resolveWikiLinkIndexTarget(index, "Exact Match")).toBeNull();
    expect(resolveWikiLinkIndexTarget(index, "Exact Alias")).toBeNull();
  });

  it("resolves basename, title, alias, and extensionless path candidates", () => {
    const index = buildWikiLinkIndex([
      document("40_Knowledge/indexed-target.md", {
        title: "Index Contract",
        aliases: ["Short Index"],
      }),
    ]);

    for (const target of [
      "indexed-target",
      "Index Contract",
      "Short Index",
      "40_Knowledge/indexed-target",
      "40_Knowledge/indexed-target.md",
    ]) {
      expect(resolveWikiLinkIndexTarget(index, target)).toBe("40_Knowledge/indexed-target.md");
    }
  });

  it("normalizes display text, heading, block, slash, angle-bracket, case, and NFC variants", () => {
    const decomposedTitle = "Cafe\u0301";
    const index = buildWikiLinkIndex([
      document("40_Knowledge/Café.md", { title: decomposedTitle }),
    ]);

    for (const target of [
      "Café#Overview|Section link",
      "Café^block-id|Block link",
      "//40_Knowledge//Café.md#Overview",
      "<40_KNOWLEDGE/Café.md>",
      decomposedTitle,
    ]) {
      expect(resolveWikiLinkIndexTarget(index, target)).toBe("40_Knowledge/Café.md");
    }
  });

  it("keeps each loose candidate ambiguous after more documents repeat it", () => {
    const index = buildWikiLinkIndex([
      document("40_Knowledge/first.md", { title: "Shared", aliases: ["Common"] }),
      document("30_Projects/second.md", { title: "Shared", aliases: ["Common"] }),
      document("20_Notes/third.md", { title: "Shared", aliases: ["Common"] }),
    ]);

    expect(index.uniqueCandidateByKey.get("shared")).toBeNull();
    expect(index.uniqueCandidateByKey.get("common")).toBeNull();
    expect(resolveWikiLinkIndexTarget(index, "Shared")).toBeNull();
    expect(resolveWikiLinkIndexTarget(index, "Common")).toBeNull();
  });

  it("deduplicates repeated outgoing links and excludes self-links", () => {
    const index = buildWikiLinkIndex([
      document("40_Knowledge/target.md", { links: ["target"] }),
      document("20_Notes/source.md", {
        links: [
          "target",
          "target#section",
          "target^block",
          "40_Knowledge/target.md|display",
        ],
      }),
    ]);

    expect([...(index.backlinksByTargetPath.get("40_Knowledge/target.md") ?? [])]).toEqual([
      "20_Notes/source.md",
    ]);
    expect(listWikiLinkIndexBacklinks(index, "40_Knowledge/target.md")).toEqual([
      "20_Notes/source.md",
    ]);
  });

  it("materializes every document and returns backlinks in deterministic lexical order", () => {
    const index = buildWikiLinkIndex([
      document("40_Knowledge/target.md"),
      document("90_Index/omega.md", { links: ["target"] }),
      document("20_Notes/alpha.md", { links: ["target"] }),
      document("50_Decisions/mid.md", { links: ["target"] }),
      document("30_Projects/zeta.md", { links: ["target"] }),
      document("60_Workflows/unlinked.md"),
    ]);

    expect([...index.documentsByPath.keys()]).toEqual([
      "40_Knowledge/target.md",
      "90_Index/omega.md",
      "20_Notes/alpha.md",
      "50_Decisions/mid.md",
      "30_Projects/zeta.md",
      "60_Workflows/unlinked.md",
    ]);
    expect(index.backlinksByTargetPath.has("60_Workflows/unlinked.md")).toBe(true);
    expect(listWikiLinkIndexBacklinks(index, "target")).toEqual([
      "20_Notes/alpha.md",
      "30_Projects/zeta.md",
      "50_Decisions/mid.md",
      "90_Index/omega.md",
    ]);
  });

  it("reads the document collection only twice regardless of edge count", () => {
    const pageCount = 80;
    const linksPerPage = 40;
    const rawDocuments = Array.from({ length: pageCount }, (_, index) => document(
      `40_Knowledge/page-${index}.md`,
      {
        aliases: [`Alias ${index}`],
        links: Array.from({ length: linksPerPage }, (__, linkIndex) => `page-${linkIndex % pageCount}`),
      },
    ));
    let indexedDocumentReads = 0;
    const observedDocuments = new Proxy(rawDocuments, {
      get(target, property, receiver) {
        if (typeof property === "string" && /^\d+$/.test(property)) indexedDocumentReads += 1;
        return Reflect.get(target, property, receiver);
      },
    });

    const index = buildWikiLinkIndex(observedDocuments);

    expect(index.documentsByPath.size).toBe(pageCount);
    expect(indexedDocumentReads).toBe(pageCount * 2);
  });
});
