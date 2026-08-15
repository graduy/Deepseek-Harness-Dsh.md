/**
 * DSH.md — DSH project memory.
 *
 * DSH.md is to DeepSeek Harness what CLAUDE.md is to Claude Code: a project-level
 * memory file that is loaded automatically and gives the agent persistent context,
 * commands, and conventions.
 *
 * DeepSeek Harness already auto-loads AGENTS.md and CLAUDE.md natively. This plugin
 * adds the DSH.md equivalent and the "create it on first entry" convenience:
 *
 *   1. Auto-load DSH.md (or dsh.md) into the model context at the start of each session.
 *   2. Bootstrap a DSH.md template when a project has no instruction files at all.
 *
 * @module dsh-project-memory
 */

export const name = "dsh-project-memory";

/** Required services: the sandboxed filesystem and the prompt registry. */
export const inject = ["fs", "systemPrompt"];

/** Instruction files that count as "the project already has docs" (bootstrap guard). */
const DSH_CANDIDATES = ["DSH.md", "dsh.md"];
const OTHER_CANDIDATES = [
  "AGENTS.md",
  "CLAUDE.md",
  "AGENTS.local.md",
  "CLAUDE.local.md",
  "DSH.local.md",
  "dsh.local.md"
];

/** Order within the runtime-context snapshot (after the sandbox/approval policy entries). */
const CONTEXT_ORDER = 120;

/** The DSH.md template written when a project has no instruction files yet. */
const TEMPLATE = [
  "# DSH.md",
  "",
  "Project memory for DeepSeek Harness (the DSH equivalent of Claude Code's `CLAUDE.md`).",
  "Loaded automatically at the start of every session in this project.",
  "",
  "## Project overview",
  "",
  "<!-- What does this project do? -->",
  "",
  "## Build, test, and run commands",
  "",
  "- Build:",
  "- Test:",
  "- Run:",
  "",
  "## Code style and conventions",
  "",
  "- ",
  "",
  "## Important notes",
  "",
  "- "
].join("\n");

/**
 * @param {import('@deepseek-ai/cordis').Context} ctx - host plugin context (provides fs + systemPrompt).
 */
export function apply(ctx) {
  // sessionId -> rendered project-memory text.
  const cache = new Map();

  // ---- path helpers (POSIX, with basic Windows tolerance) ----
  function norm(p) {
    return String(p).replace(/\\/g, "/");
  }
  function dirname(p) {
    p = norm(p).replace(/\/+$/, "");
    const i = p.lastIndexOf("/");
    if (i < 0) return p;
    if (i === 0) return "/";
    return p.slice(0, i);
  }
  function joinPath(a, b) {
    const aTrim = norm(a == null ? "" : a).replace(/\/+$/, "");
    const bTrim = norm(b == null ? "" : b).replace(/^\/+/, "");
    if (aTrim === "") return bTrim;
    if (bTrim === "") return aTrim;
    return aTrim === "/" ? "/" + bTrim : aTrim + "/" + bTrim;
  }

  // ---- fs helpers ----
  async function statPath(path) {
    try {
      const target = await ctx.fs.resolve(path);
      return await ctx.fs.stat(target);
    } catch {
      return undefined;
    }
  }
  async function readPath(path) {
    try {
      const target = await ctx.fs.resolve(path);
      return await ctx.fs.readText(target);
    } catch {
      return null;
    }
  }
  async function writePath(path, content) {
    const target = await ctx.fs.resolve(path);
    return await ctx.fs.writeText(target, content);
  }

  // ---- project root + root->cwd chain ----
  async function findProjectRoot(cwd) {
    let current = norm(cwd);
    for (;;) {
      if ((await statPath(joinPath(current, ".git"))) !== undefined) return current;
      const parent = dirname(current);
      if (parent === current) return norm(cwd);
      current = parent;
    }
  }
  function ancestorChain(root, cwd) {
    const chain = [];
    let current = norm(cwd);
    const r = norm(root);
    for (;;) {
      chain.push(current);
      if (current === r) break;
      const parent = dirname(current);
      if (parent === current) break;
      current = parent;
    }
    return chain.reverse();
  }

  function renderMemory(content, path) {
    return "<system-reminder>\n"
      + "The following project instructions apply to your work in this project. "
      + "They do not override system or direct user instructions.\n\n"
      + "Instructions from: " + path + "\n\n"
      + String(content).trim() + "\n"
      + "</system-reminder>";
  }

  // Resolve, bootstrap, and read one session's memory.
  async function loadProjectMemory(agent) {
    const cwd = agent.session && agent.session.header ? agent.session.header.cwd : undefined;
    if (!cwd) return;

    const root = await findProjectRoot(cwd);
    const chain = ancestorChain(root, cwd);

    let dshPath = null;
    let hasAny = false;
    for (const dir of chain) {
      for (const candidate of DSH_CANDIDATES) {
        const p = joinPath(dir, candidate);
        if ((await statPath(p)) !== undefined) dshPath = p; // most specific wins
      }
      for (const candidate of OTHER_CANDIDATES) {
        if ((await statPath(joinPath(dir, candidate))) !== undefined) hasAny = true;
      }
    }
    if (dshPath !== null) hasAny = true;

    let content = null;
    let pathLabel = null;
    if (dshPath !== null) {
      content = await readPath(dshPath);
      pathLabel = dshPath;
    } else if (!hasAny) {
      const created = joinPath(root, "DSH.md");
      try {
        await writePath(created, TEMPLATE);
        content = TEMPLATE;
        pathLabel = created;
        console.log("[dsh-project-memory] created " + created);
      } catch (err) {
        console.error("[dsh-project-memory] failed to create DSH.md", err);
        return;
      }
    }

    if (content !== null && String(content).trim() !== "") {
      cache.set(agent.id, renderMemory(content, pathLabel));
    }
  }

  // One global context contribution whose text provider reads the cache for the
  // agent being assembled, so each session gets only its own project's memory.
  ctx.effect(() => ctx.systemPrompt.context({
    name: "dsh-project-memory",
    order: CONTEXT_ORDER,
    text: (context) => {
      const agent = context && context.agent;
      if (agent === undefined) return "";
      return cache.get(agent.id) || "";
    }
  }), "dsh-project-memory.context");

  ctx.on("agent/session-start", (payload) => {
    const agent = payload && payload.agent;
    if (!agent) return;
    loadProjectMemory(agent).catch((err) => {
      console.error("[dsh-project-memory] session-start failed", err);
    });
  });

  ctx.on("agent/disposed", (payload) => {
    const agent = payload && payload.agent;
    if (agent) cache.delete(agent.id);
  });
}
