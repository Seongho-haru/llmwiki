import { readdirSync, readFileSync, statSync } from "node:fs";

export const REQUIRED_WIKI_DIRECTORIES = [
  "10_Sources",
  "20_Notes",
  "30_Projects",
  "40_Knowledge",
  "50_Decisions",
  "60_Workflows",
  "90_Index",
] as const;

// Existing LLM Wiki v2 vaults are healthy without plugin-owned control files.
export const REQUIRED_WIKI_FILES = [] as const;
export const KARPATHY_LLM_WIKI_GIST_URL = "https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f";

function templateFile(path: string): string {
  return readFileSync(new URL(`../templates/${path}`, import.meta.url), "utf8");
}

function agentInstructionFiles(agentKey: string): Record<string, string> {
  const root = new URL(`../agents/${agentKey}/`, import.meta.url);
  const files: Record<string, string> = {};

  function walk(relativeDir: string) {
    const dirUrl = new URL(relativeDir ? `${relativeDir}/` : "./", root);
    for (const entry of readdirSync(dirUrl)) {
      if (entry === ".DS_Store") continue;
      const relativePath = relativeDir ? `${relativeDir}/${entry}` : entry;
      const entryUrl = new URL(relativePath, root);
      const stat = statSync(entryUrl);
      if (stat.isDirectory()) {
        walk(relativePath);
      } else if (stat.isFile()) {
        files[relativePath] = readFileSync(entryUrl, "utf8");
      }
    }
  }

  walk("");
  return Object.fromEntries(Object.entries(files).sort(([left], [right]) => left.localeCompare(right)));
}

export const DEFAULT_WIKI_SCHEMA = templateFile("AGENTS.md");
export const DEFAULT_AGENT_INSTRUCTION_FILES = agentInstructionFiles("wiki-maintainer");
export const DEFAULT_AGENT_INSTRUCTIONS = DEFAULT_AGENT_INSTRUCTION_FILES["AGENTS.md"] ?? "";
export const DEFAULT_MOC = templateFile("90_Index/LLM Wiki 운영 MOC.md");
export const DEFAULT_WORKFLOW = templateFile("60_Workflows/LLM Wiki 운영 워크플로우.md");
export const DEFAULT_GITIGNORE = templateFile("gitignore.template");

// Deprecated aliases retained for callers compiled against the alpha template API.
// They no longer bootstrap IDEA.md, wiki/index.md, or wiki/log.md.
export const DEFAULT_IDEA = "";
export const DEFAULT_INDEX = DEFAULT_MOC;
export const DEFAULT_LOG = "";

export const QUERY_PROMPT = `Answer from the LLM Wiki using the installed wiki-query skill.

Inspect relevant pages across the target space's seven lifecycle roots and start with the most relevant MOCs under 90_Index/. Verify substantive claims against preserved material in 10_Sources/ and cite vault pages with Obsidian wikilinks. If evidence is insufficient, include a 필요한 데이터 section naming the missing subject, required source type, and files already checked. Offer to file durable synthesis into the appropriate lifecycle root and update the relevant MOC when navigation changes. Always pass the operation issue's wikiId and spaceSlug to LLM Wiki tools.
`;

export const LINT_PROMPT = `Lint the LLM Wiki using the installed wiki-lint skill.

Audit the target space only for contradictions, stale claims, orphan pages, unresolved or ambiguous Obsidian wikilinks, weak source provenance, lifecycle misclassification, and MOC drift under 90_Index/. Return findings in the Paperclip operation issue grouped by severity with concrete paths, evidence, suggested fixes, and a 필요한 데이터 section for evidence gaps. Do not edit vault files during lint. Always pass the operation issue's wikiId and spaceSlug to LLM Wiki tools.
`;

export const BOOTSTRAP_FILES: ReadonlyArray<{ path: string; contents: string }> = [
  { path: ".gitignore", contents: DEFAULT_GITIGNORE },
  { path: "AGENTS.md", contents: DEFAULT_WIKI_SCHEMA },
  { path: "10_Sources/Incoming/.gitkeep", contents: "" },
  { path: "20_Notes/.gitkeep", contents: "" },
  { path: "30_Projects/.gitkeep", contents: "" },
  { path: "40_Knowledge/.gitkeep", contents: "" },
  { path: "50_Decisions/.gitkeep", contents: "" },
  { path: "60_Workflows/LLM Wiki 운영 워크플로우.md", contents: DEFAULT_WORKFLOW },
  { path: "90_Index/LLM Wiki 운영 MOC.md", contents: DEFAULT_MOC },
];
