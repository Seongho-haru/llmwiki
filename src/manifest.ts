import { readFileSync } from "node:fs";
import type { PaperclipPluginManifestV1 } from "@paperclipai/plugin-sdk";
import { DEFAULT_AGENT_INSTRUCTION_FILES, DEFAULT_AGENT_INSTRUCTIONS } from "./templates.js";

export const PLUGIN_ID = "paperclipai.plugin-llm-wiki";
export const WIKI_ROOT_FOLDER_KEY = "wiki-root";
export const WIKI_MAINTAINER_AGENT_KEY = "wiki-maintainer";
export const WIKI_MAINTAINER_SKILL_KEY = "wiki-maintainer";
export const WIKI_INGEST_SKILL_KEY = "wiki-ingest";
export const WIKI_QUERY_SKILL_KEY = "wiki-query";
export const WIKI_LINT_SKILL_KEY = "wiki-lint";
export const PAPERCLIP_DISTILL_SKILL_KEY = "paperclip-distill";
export const INDEX_REFRESH_SKILL_KEY = "index-refresh";
export const WIKI_PROJECT_KEY = "llm-wiki";
export const CURSOR_WINDOW_ROUTINE_KEY = "cursor-window-processing";
export const NIGHTLY_LINT_ROUTINE_KEY = "nightly-wiki-lint";
export const INDEX_REFRESH_ROUTINE_KEY = "index-refresh";
export const DEFAULT_MAX_SOURCE_BYTES = 250000;
export const DEFAULT_MAX_PAPERCLIP_ISSUE_SOURCE_CHARS = 12000;
export const DEFAULT_MAX_PAPERCLIP_CURSOR_WINDOW_CHARS = 60000;
export const DEFAULT_MAX_PAPERCLIP_ROUTINE_RUN_CHARS = 120000;
export const DEFAULT_PAPERCLIP_COST_CENTS_PER_1K_CHARS = 1;
export const WIKI_MAINTENANCE_ROUTINE_KEYS = [
  CURSOR_WINDOW_ROUTINE_KEY,
  NIGHTLY_LINT_ROUTINE_KEY,
  INDEX_REFRESH_ROUTINE_KEY,
] as const;
export const WIKI_MANAGED_SKILL_KEYS = [
  WIKI_MAINTAINER_SKILL_KEY,
  WIKI_INGEST_SKILL_KEY,
  WIKI_QUERY_SKILL_KEY,
  WIKI_LINT_SKILL_KEY,
  PAPERCLIP_DISTILL_SKILL_KEY,
  INDEX_REFRESH_SKILL_KEY,
] as const;

function canonicalSkillKey(skillKey: string) {
  return `plugin/paperclipai-plugin-llm-wiki/${skillKey}`;
}

function skillMarkdown(skillKey: (typeof WIKI_MANAGED_SKILL_KEYS)[number]) {
  return readFileSync(new URL(`../skills/${skillKey}/SKILL.md`, import.meta.url), "utf8");
}

export const WIKI_MAINTAINER_SKILL_CANONICAL_KEY = canonicalSkillKey(WIKI_MAINTAINER_SKILL_KEY);
export const WIKI_MANAGED_SKILL_CANONICAL_KEYS = WIKI_MANAGED_SKILL_KEYS.map(canonicalSkillKey);

const CURSOR_WINDOW_ROUTINE_DESCRIPTION = `Distill bounded Paperclip text windows into the LLM Wiki v2 lifecycle.

Run procedure:
Target space: default (slug: default). Paperclip-derived indexing currently writes only into the default space, so this routine never sweeps other spaces. Per-space Paperclip ingestion profiles are a later phase; until they ship, treat any prompt to operate on a non-default space here as a bug and stop.
1. Resolve the configured vault root, read vault instructions when present, and inspect relevant MOCs under 90_Index/.
2. Review allowed Paperclip issue descriptions, comment bodies, and document bodies. Skip plugin-operation issues so output does not feed back into itself. Attachments and work products remain metadata-only.
3. Preserve Paperclip source snapshots under 10_Sources/Paperclip/. Never rewrite source material.
4. Map current project state to 30_Projects/<project>.md, reusable concepts to 40_Knowledge/, explicit choices to 50_Decisions/, and repeatable procedures to 60_Workflows/. Group by concept, decision, blocker, and next action rather than issue ids or run chronology.
5. Use Obsidian wikilinks and update the relevant 90_Index/ MOCs when navigation changes. Always pass wikiId \`default\` and spaceSlug \`default\` to LLM Wiki tools.
6. Comment on the routine issue with the source window, changed paths, warnings, follow-up work, and a 필요한 데이터 section for unsupported gaps. If there is no durable signal, say so in the issue comment and close the issue without creating a synthetic vault log.`;

const NIGHTLY_LINT_ROUTINE_DESCRIPTION = `Audit the LLM Wiki v2 vault for lifecycle, provenance, link, and MOC health.

Run procedure:
Target space: default (slug: default). Paperclip-derived indexing currently writes only into the default space, so this routine never sweeps other spaces. Per-space Paperclip ingestion profiles are a later phase; until they ship, treat any prompt to operate on a non-default space here as a bug and stop.
1. Resolve the configured vault root, read vault instructions when present, inspect the relevant 90_Index/ MOCs, and list content across all seven lifecycle roots.
2. Check source preservation, weak or circular provenance, contradictory or stale claims, lifecycle misclassification, orphan pages, broken or ambiguous Obsidian links, MOC drift, and accidentally indexed non-content artifacts.
3. Read relevant maintained pages and preserved 10_Sources/ evidence (especially 10_Sources/Incoming and 10_Sources/Paperclip). Do not invent missing provenance and do not edit vault files during lint.
4. Always pass wikiId \`default\` and spaceSlug \`default\` to LLM Wiki tools.
5. Comment on the routine issue with findings grouped by severity, exact paths, evidence, suggested follow-up, and 필요한 데이터 for gaps.
6. Close the routine issue with severity counts and unresolved findings. The Paperclip issue is the audit record; do not create a synthetic vault log.`;

const INDEX_REFRESH_ROUTINE_DESCRIPTION = `Refresh relevant LLM Wiki v2 MOCs under 90_Index/.

Run procedure:
Target space: default (slug: default). Paperclip-derived indexing currently writes only into the default space, so this routine never sweeps other spaces. Per-space Paperclip ingestion profiles are a later phase; until they ship, treat any prompt to operate on a non-default space here as a bug and stop.
1. Resolve the configured vault root, read vault instructions when present, inspect current MOCs under 90_Index/, and list pages across the seven lifecycle roots.
2. Identify the MOCs responsible for the affected projects and domains. There is no required synthetic global index.
3. Reconcile missing, removed, renamed, and reclassified pages using valid Obsidian wikilinks. Path-qualify ambiguous titles and preserve aliases plus heading/block suffixes.
4. Preserve editorial grouping and specialized MOCs. Do not rewrite content pages outside 90_Index/. Always pass wikiId \`default\` and spaceSlug \`default\` to LLM Wiki tools.
5. Comment on the routine issue with changed MOCs, link counts, unresolved navigation problems, and 필요한 데이터 when classification or summary evidence is missing.
6. Close the routine issue with the MOC changes and follow-up needed; do not create a synthetic vault log.`;

const manifest: PaperclipPluginManifestV1 = {
  id: PLUGIN_ID,
  apiVersion: 1,
  version: "0.1.3-rc.0",
  displayName: "LLM Wiki",
  description: "Native LLM Wiki v2 Obsidian vault integration for source capture, lifecycle-aware knowledge maintenance, query, lint, and MOC workflows.",
  author: "Paperclip",
  categories: ["automation", "ui"],
  capabilities: [
    "events.subscribe",
    "api.routes.register",
    "database.namespace.migrate",
    "database.namespace.read",
    "database.namespace.write",
    "companies.read",
    "projects.read",
    "projects.managed",
    "skills.managed",
    "issues.read",
    "issue.subtree.read",
    "issues.create",
    "issues.update",
    "issues.wakeup",
    "issues.orchestration.read",
    "issue.comments.read",
    "issue.comments.create",
    "issue.documents.read",
    "issue.documents.write",
    "agents.read",
    "agents.managed",
    "agent.sessions.create",
    "agent.sessions.list",
    "agent.sessions.send",
    "agent.sessions.close",
    "routines.managed",
    "local.folders",
    "agent.tools.register",
    "metrics.write",
    "activity.log.write",
    "plugin.state.read",
    "plugin.state.write",
    "ui.sidebar.register",
    "ui.page.register"
  ],
  entrypoints: {
    worker: "./dist/worker.js",
    ui: "./dist/ui"
  },
  database: {
    namespaceSlug: "llm_wiki",
    migrationsDir: "migrations",
    coreReadTables: ["companies", "issues", "projects", "agents"]
  },
  localFolders: [
    {
      folderKey: WIKI_ROOT_FOLDER_KEY,
      displayName: "LLM Wiki vault",
      description: "Company-scoped LLM Wiki v2 Obsidian vault using 10_Sources, 20_Notes, 30_Projects, 40_Knowledge, 50_Decisions, 60_Workflows, and 90_Index.",
      access: "readWrite",
      requiredDirectories: [
        "10_Sources",
        "20_Notes",
        "30_Projects",
        "40_Knowledge",
        "50_Decisions",
        "60_Workflows",
        "90_Index"
      ],
      requiredFiles: []
    }
  ],
  agents: [
    {
      agentKey: WIKI_MAINTAINER_AGENT_KEY,
      displayName: "Wiki Maintainer",
      role: "knowledge-maintainer",
      title: "LLM Wiki Maintainer",
      icon: "book-open",
      capabilities: "Preserves source material, maintains lifecycle-classified Obsidian pages and MOCs, answers source-backed questions, and reports evidence gaps through Paperclip issues.",
      adapterType: "claude_local",
      adapterPreference: ["claude_local", "codex_local", "gemini_local", "opencode_local", "cursor", "pi_local"],
      adapterConfig: {
        dangerouslySkipPermissions: false,
        dangerouslyBypassApprovalsAndSandbox: false,
        sandbox: true,
        paperclipSkillSync: {
          desiredSkills: WIKI_MANAGED_SKILL_CANONICAL_KEYS
        }
      },
      runtimeConfig: {
        modelProfiles: {
          cheap: {
            purpose: "classification, lint planning, index maintenance"
          }
        }
      },
      permissions: {
        pluginTools: [PLUGIN_ID]
      },
      status: "paused",
      budgetMonthlyCents: 0,
      instructions: {
        entryFile: "AGENTS.md",
        content: DEFAULT_AGENT_INSTRUCTIONS,
        files: DEFAULT_AGENT_INSTRUCTION_FILES,
        assetPath: "agents/wiki-maintainer"
      }
    }
  ],
  projects: [
    {
      projectKey: WIKI_PROJECT_KEY,
      displayName: "LLM Wiki",
      description: "Plugin-managed control-plane area for LLM Wiki ingest, query, lint, distillation, and MOC operation issues.",
      status: "in_progress",
      color: "#2563eb"
    }
  ],
  skills: [
    {
      skillKey: WIKI_MAINTAINER_SKILL_KEY,
      displayName: "LLM Wiki Maintainer",
      slug: "llm-wiki-maintainer",
      description: "Maintain a source-backed LLM Wiki v2 vault with lifecycle placement, Obsidian links, relevant MOC updates, and explicit missing-data reporting.",
      markdown: skillMarkdown(WIKI_MAINTAINER_SKILL_KEY)
    },
    {
      skillKey: WIKI_INGEST_SKILL_KEY,
      displayName: "Wiki Ingest",
      slug: WIKI_INGEST_SKILL_KEY,
      description: "Preserve a captured 10_Sources item and turn it into source-backed notes and durable lifecycle pages.",
      markdown: skillMarkdown(WIKI_INGEST_SKILL_KEY)
    },
    {
      skillKey: WIKI_QUERY_SKILL_KEY,
      displayName: "Wiki Query",
      slug: WIKI_QUERY_SKILL_KEY,
      description: "Answer questions from the LLM Wiki with citations and optional durable synthesis.",
      markdown: skillMarkdown(WIKI_QUERY_SKILL_KEY)
    },
    {
      skillKey: WIKI_LINT_SKILL_KEY,
      displayName: "Wiki Lint",
      slug: WIKI_LINT_SKILL_KEY,
      description: "Read-only audit for source, lifecycle, Obsidian link, contradiction, and MOC health.",
      markdown: skillMarkdown(WIKI_LINT_SKILL_KEY)
    },
    {
      skillKey: PAPERCLIP_DISTILL_SKILL_KEY,
      displayName: "Paperclip Distill",
      slug: PAPERCLIP_DISTILL_SKILL_KEY,
      description: "Turn allowed Paperclip text snapshots into source-backed project state, knowledge, decisions, workflows, and MOC updates.",
      markdown: skillMarkdown(PAPERCLIP_DISTILL_SKILL_KEY)
    },
    {
      skillKey: INDEX_REFRESH_SKILL_KEY,
      displayName: "MOC Refresh",
      slug: INDEX_REFRESH_SKILL_KEY,
      description: "Reconcile relevant MOCs under 90_Index with the actual lifecycle pages and Obsidian links.",
      markdown: skillMarkdown(INDEX_REFRESH_SKILL_KEY)
    }
  ],
  routines: [
    {
      routineKey: CURSOR_WINDOW_ROUTINE_KEY,
      title: "Process LLM Wiki updates",
      description: CURSOR_WINDOW_ROUTINE_DESCRIPTION,
      status: "paused",
      priority: "low",
      assigneeRef: { resourceKind: "agent", resourceKey: WIKI_MAINTAINER_AGENT_KEY },
      projectRef: { resourceKind: "project", resourceKey: WIKI_PROJECT_KEY },
      concurrencyPolicy: "skip_if_active",
      catchUpPolicy: "skip_missed",
      triggers: [
        {
          kind: "schedule",
          label: "Every 6 hours",
          enabled: false,
          cronExpression: "0 */6 * * *",
          timezone: "UTC",
          signingMode: null,
          replayWindowSec: null
        }
      ],
      issueTemplate: {
        surfaceVisibility: "plugin_operation",
        originId: "routine:cursor-window-processing",
        billingCode: "plugin-llm-wiki:distillation"
      }
    },
    {
      routineKey: NIGHTLY_LINT_ROUTINE_KEY,
      title: "Run LLM Wiki lint",
      description: NIGHTLY_LINT_ROUTINE_DESCRIPTION,
      status: "paused",
      priority: "low",
      assigneeRef: { resourceKind: "agent", resourceKey: WIKI_MAINTAINER_AGENT_KEY },
      projectRef: { resourceKind: "project", resourceKey: WIKI_PROJECT_KEY },
      concurrencyPolicy: "skip_if_active",
      catchUpPolicy: "skip_missed",
      triggers: [
        {
          kind: "schedule",
          label: "Nightly",
          enabled: false,
          cronExpression: "0 3 * * *",
          timezone: "UTC",
          signingMode: null,
          replayWindowSec: null
        }
      ],
      issueTemplate: {
        surfaceVisibility: "plugin_operation",
        originId: "routine:nightly-wiki-lint",
        billingCode: "plugin-llm-wiki:maintenance"
      }
    },
    {
      routineKey: INDEX_REFRESH_ROUTINE_KEY,
      title: "Refresh LLM Wiki MOCs",
      description: INDEX_REFRESH_ROUTINE_DESCRIPTION,
      status: "paused",
      priority: "low",
      assigneeRef: { resourceKind: "agent", resourceKey: WIKI_MAINTAINER_AGENT_KEY },
      projectRef: { resourceKind: "project", resourceKey: WIKI_PROJECT_KEY },
      concurrencyPolicy: "skip_if_active",
      catchUpPolicy: "skip_missed",
      triggers: [
        {
          kind: "schedule",
          label: "Hourly",
          enabled: false,
          cronExpression: "0 * * * *",
          timezone: "UTC",
          signingMode: null,
          replayWindowSec: null
        }
      ],
      issueTemplate: {
        surfaceVisibility: "plugin_operation",
        originId: "routine:index-refresh",
        billingCode: "plugin-llm-wiki:maintenance"
      }
    }
  ],
  tools: [
    {
      name: "wiki_search",
      displayName: "Search Wiki",
      description: "Search page and source metadata across the seven LLM Wiki v2 lifecycle roots in one space, including existing vault files not created by the plugin. Pass the operation issue's spaceSlug.",
      parametersSchema: {
        type: "object",
        properties: {
          companyId: { type: "string" },
          wikiId: { type: "string" },
          spaceSlug: { type: "string" },
          query: { type: "string" },
          limit: { type: "number" }
        },
        required: ["companyId", "wikiId", "query"]
      }
    },
    {
      name: "wiki_read_page",
      displayName: "Read Wiki Page",
      description: "Read a Markdown page from any LLM Wiki v2 lifecycle root in one space without normalizing its frontmatter or Obsidian links. Pass the operation issue's spaceSlug.",
      parametersSchema: {
        type: "object",
        properties: {
          companyId: { type: "string" },
          wikiId: { type: "string" },
          spaceSlug: { type: "string" },
          path: { type: "string" }
        },
        required: ["companyId", "wikiId", "path"]
      }
    },
    {
      name: "wiki_write_page",
      displayName: "Write Wiki Page",
      description: "Atomically write maintained Markdown under 20_Notes, 30_Projects, 40_Knowledge, 50_Decisions, 60_Workflows, or 90_Index after path validation and optional hash conflict checks. Writes under 10_Sources are rejected. Pass the operation issue's spaceSlug.",
      parametersSchema: {
        type: "object",
        properties: {
          companyId: { type: "string" },
          wikiId: { type: "string" },
          spaceSlug: { type: "string" },
          path: { type: "string" },
          contents: { type: "string" },
          expectedHash: { type: "string" },
          summary: { type: "string" }
        },
        required: ["companyId", "wikiId", "path", "contents"]
      }
    },
    {
      name: "wiki_propose_patch",
      displayName: "Propose Wiki Patch",
      description: "Return a structured proposed maintained-page write for one space without changing files. Destinations follow the writable LLM Wiki v2 lifecycle roots; 10_Sources is immutable. Pass the operation issue's spaceSlug.",
      parametersSchema: {
        type: "object",
        properties: {
          companyId: { type: "string" },
          wikiId: { type: "string" },
          spaceSlug: { type: "string" },
          path: { type: "string" },
          contents: { type: "string" },
          summary: { type: "string" }
        },
        required: ["companyId", "wikiId", "path", "contents"]
      }
    },
    {
      name: "wiki_list_sources",
      displayName: "List Wiki Sources",
      description: "Return preserved source metadata from 10_Sources in one wiki space. Pass the operation issue's spaceSlug.",
      parametersSchema: {
        type: "object",
        properties: {
          companyId: { type: "string" },
          wikiId: { type: "string" },
          spaceSlug: { type: "string" },
          limit: { type: "number" }
        },
        required: ["companyId", "wikiId"]
      }
    },
    {
      name: "wiki_read_source",
      displayName: "Read Wiki Source",
      description: "Read a preserved source under 10_Sources in one wiki space without modifying it. The rawPath parameter name is retained for API compatibility and accepts a vault-relative 10_Sources path. Pass the operation issue's spaceSlug.",
      parametersSchema: {
        type: "object",
        properties: {
          companyId: { type: "string" },
          wikiId: { type: "string" },
          spaceSlug: { type: "string" },
          rawPath: { type: "string" }
        },
        required: ["companyId", "wikiId", "rawPath"]
      }
    },
    {
      name: "wiki_update_index",
      displayName: "Update Wiki MOC",
      description: "Atomically update one relevant Markdown MOC under 90_Index with optional hash conflict checks. Native v2 vaults do not require a synthetic global index. Pass the operation issue's spaceSlug and target MOC path.",
      parametersSchema: {
        type: "object",
        properties: {
          companyId: { type: "string" },
          wikiId: { type: "string" },
          spaceSlug: { type: "string" },
          path: { type: "string" },
          contents: { type: "string" },
          expectedHash: { type: "string" }
        },
        required: ["companyId", "wikiId", "path", "contents"]
      }
    },
    {
      name: "wiki_list_backlinks",
      displayName: "List Wiki Backlinks",
      description: "Return resolved backlinks for a page using exact path, path without .md, unambiguous basename/title, and frontmatter aliases. Pass the operation issue's spaceSlug.",
      parametersSchema: {
        type: "object",
        properties: {
          companyId: { type: "string" },
          wikiId: { type: "string" },
          spaceSlug: { type: "string" },
          path: { type: "string" }
        },
        required: ["companyId", "wikiId", "path"]
      }
    },
    {
      name: "wiki_list_pages",
      displayName: "List Wiki Pages",
      description: "Return known content pages from all seven lifecycle roots in one wiki space, excluding Obsidian state, trash, AppleDouble files, and generated OCR page caches. Pass the operation issue's spaceSlug.",
      parametersSchema: {
        type: "object",
        properties: {
          companyId: { type: "string" },
          wikiId: { type: "string" },
          spaceSlug: { type: "string" },
          page: {
            type: "number",
            description: "1-based page number. Missing or invalid values normalize to 1."
          },
          perPage: {
            type: "number",
            description: "Page size. Defaults to 200 and is capped at 500."
          },
          pageType: { type: "string" },
          includeRaw: {
            type: "boolean",
            description: "Include compatibility source rows alongside the page result."
          },
          limit: {
            type: "number",
            description: "Deprecated page-size input retained for compatibility. Ignored when perPage is provided.",
            deprecated: true
          }
        },
        required: ["companyId", "wikiId"]
      }
    }
  ],
  apiRoutes: [
    {
      routeKey: "overview",
      method: "GET",
      path: "/overview",
      auth: "board-or-agent",
      capability: "api.routes.register",
      companyResolution: { from: "query", key: "companyId" }
    },
    {
      routeKey: "bootstrap",
      method: "POST",
      path: "/bootstrap",
      auth: "board",
      capability: "api.routes.register",
      companyResolution: { from: "body", key: "companyId" }
    },
    {
      routeKey: "capture-source",
      method: "POST",
      path: "/sources",
      auth: "board-or-agent",
      capability: "api.routes.register",
      companyResolution: { from: "body", key: "companyId" }
    },
    {
      routeKey: "spaces",
      method: "GET",
      path: "/spaces",
      auth: "board-or-agent",
      capability: "api.routes.register",
      companyResolution: { from: "query", key: "companyId" }
    },
    {
      routeKey: "create-space",
      method: "POST",
      path: "/spaces",
      auth: "board",
      capability: "api.routes.register",
      companyResolution: { from: "body", key: "companyId" }
    },
    {
      routeKey: "update-space",
      method: "PATCH",
      path: "/spaces/:spaceSlug",
      auth: "board",
      capability: "api.routes.register",
      companyResolution: { from: "body", key: "companyId" }
    },
    {
      routeKey: "bootstrap-space",
      method: "POST",
      path: "/spaces/:spaceSlug/bootstrap",
      auth: "board",
      capability: "api.routes.register",
      companyResolution: { from: "body", key: "companyId" }
    },
    {
      routeKey: "archive-space",
      method: "POST",
      path: "/spaces/:spaceSlug/archive",
      auth: "board",
      capability: "api.routes.register",
      companyResolution: { from: "body", key: "companyId" }
    },
    {
      routeKey: "operations",
      method: "GET",
      path: "/operations",
      auth: "board-or-agent",
      capability: "api.routes.register",
      companyResolution: { from: "query", key: "companyId" }
    },
    {
      routeKey: "start-query",
      method: "POST",
      path: "/query-sessions",
      auth: "board",
      capability: "api.routes.register",
      companyResolution: { from: "body", key: "companyId" }
    },
    {
      routeKey: "file-as-page",
      method: "POST",
      path: "/file-as-page",
      auth: "board",
      capability: "api.routes.register",
      companyResolution: { from: "body", key: "companyId" }
    }
  ],
  ui: {
    slots: [
      {
        type: "sidebar",
        id: "wiki-sidebar",
        displayName: "Wiki",
        exportName: "SidebarLink",
        order: 35
      },
      {
        type: "page",
        id: "wiki-page",
        displayName: "Wiki",
        exportName: "WikiPage",
        routePath: "wiki"
      },
      {
        type: "routeSidebar",
        id: "wiki-route-sidebar",
        displayName: "Wiki",
        exportName: "WikiRouteSidebar",
        routePath: "wiki"
      }
    ]
  }
};

export default manifest;
