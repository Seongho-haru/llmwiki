export type WikiLinkDocument = {
  path: string;
  title?: string | null;
  aliases?: readonly string[];
  links: readonly string[];
};

export type WikiLinkIndex = {
  documentsByPath: ReadonlyMap<string, WikiLinkDocument>;
  exactPathByKey: ReadonlyMap<string, string>;
  uniqueCandidateByKey: ReadonlyMap<string, string | null>;
  backlinksByTargetPath: ReadonlyMap<string, ReadonlySet<string>>;
};

function normalizeLinkTarget(value: string): string | null {
  const target = value
    .trim()
    .replace(/^<|>$/g, "")
    .split("|", 1)[0]
    ?.split(/[\^#]/, 1)[0]
    ?.trim()
    .replace(/^\/+/, "")
    .replace(/\.md$/i, "")
    .replace(/\/{2,}/g, "/")
    .normalize("NFC");
  return target || null;
}

function linkLookupKey(value: string): string | null {
  return normalizeLinkTarget(value)?.toLocaleLowerCase() ?? null;
}

function basenameCandidate(path: string): string {
  return path.split("/").pop()?.replace(/\.md$/i, "") ?? path;
}

function recordUniqueCandidate(
  candidates: Map<string, string | null>,
  value: string | null | undefined,
  path: string,
): void {
  if (value == null) return;
  const key = linkLookupKey(value);
  if (!key) return;

  if (!candidates.has(key)) {
    candidates.set(key, path);
    return;
  }
  if (candidates.get(key) !== path) candidates.set(key, null);
}

export function buildWikiLinkIndex(documents: readonly WikiLinkDocument[]): WikiLinkIndex {
  const documentsByPath = new Map<string, WikiLinkDocument>();
  const exactPathByKey = new Map<string, string>();
  const ambiguousExactPathKeys = new Set<string>();
  const uniqueCandidateByKey = new Map<string, string | null>();
  const backlinksByTargetPath = new Map<string, Set<string>>();

  // Pass one materializes every page and the constant-time target lookup maps.
  for (const document of documents) {
    documentsByPath.set(document.path, document);
    backlinksByTargetPath.set(document.path, new Set());

    const exactKey = linkLookupKey(document.path);
    if (exactKey && !ambiguousExactPathKeys.has(exactKey)) {
      const currentPath = exactPathByKey.get(exactKey);
      if (currentPath == null || currentPath === document.path) {
        exactPathByKey.set(exactKey, document.path);
      } else {
        exactPathByKey.delete(exactKey);
        ambiguousExactPathKeys.add(exactKey);
      }
    }

    recordUniqueCandidate(uniqueCandidateByKey, basenameCandidate(document.path), document.path);
    recordUniqueCandidate(uniqueCandidateByKey, document.title, document.path);
    for (const alias of document.aliases ?? []) {
      recordUniqueCandidate(uniqueCandidateByKey, alias, document.path);
    }
  }

  const index: WikiLinkIndex = {
    documentsByPath,
    exactPathByKey,
    uniqueCandidateByKey,
    backlinksByTargetPath,
  };

  // Pass two resolves each edge once. Sets collapse repeated outgoing links to
  // the same page, and self-links never enter the reverse index.
  for (const document of documents) {
    for (const link of document.links) {
      const targetPath = resolveWikiLinkIndexTarget(index, link);
      if (!targetPath || targetPath === document.path) continue;
      backlinksByTargetPath.get(targetPath)?.add(document.path);
    }
  }

  return index;
}

export function resolveWikiLinkIndexTarget(index: WikiLinkIndex, target: string): string | null {
  const key = linkLookupKey(target);
  if (!key) return null;
  return index.exactPathByKey.get(key) ?? index.uniqueCandidateByKey.get(key) ?? null;
}

export function listWikiLinkIndexBacklinks(index: WikiLinkIndex, targetPath: string): string[] {
  const resolvedPath = index.documentsByPath.has(targetPath)
    ? targetPath
    : resolveWikiLinkIndexTarget(index, targetPath);
  if (!resolvedPath) return [];
  return [...(index.backlinksByTargetPath.get(resolvedPath) ?? [])]
    .sort((left, right) => left.localeCompare(right));
}
