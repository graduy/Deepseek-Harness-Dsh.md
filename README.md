# DSH.md — DSH Project Memory

[English](#english) · [中文](#chinese)

> **DSH.md** is to DeepSeek Harness what `CLAUDE.md` is to Claude Code: a project-level memory file that is loaded automatically and gives the agent persistent context, commands, and conventions. This plugin auto-loads `DSH.md`, and creates it for you the first time you enter a project that has no instruction files yet.

> **DSH.md** 之于 DeepSeek Harness，就像 `CLAUDE.md` 之于 Claude Code：一个项目级的记忆文件，会被自动加载，为 Agent 提供持久的上下文、命令与约定。本插件会自动加载 `DSH.md`，并在你首次进入一个还没有任何指令文件的项目时，自动帮你创建它。

---

<a id="english"></a>
## English

### Why this exists

DeepSeek Harness already loads `AGENTS.md` and `CLAUDE.md` natively (the `agent-instructions` service reads them hierarchically from the project root down to the working directory). This plugin fills the two gaps for a first-class `DSH.md` experience:

1. **Auto-load `DSH.md`** — read `DSH.md` (or lowercase `dsh.md`) from the project and inject it into the model context at the start of every session.
2. **Bootstrap `DSH.md`** — when a project has *no* instruction files at all, create a `DSH.md` template in the project root so the agent always has a place for project memory.

### How it works

On each `agent/session-start`, the plugin:

1. Reads the session's working directory (`cwd`).
2. Walks upward to find the project root (the first directory containing `.git`; falls back to `cwd`).
3. Scans the `root → cwd` chain for instruction files (`AGENTS.md`, `CLAUDE.md`, `DSH.md`/`dsh.md`, and their `.local` variants).
4. If `DSH.md` exists, loads the most specific one; otherwise, if no instruction file exists anywhere, writes a `DSH.md` template at the project root.
5. Injects the content into the model as a `<system-reminder>` runtime-context entry, scoped per session.

### Behavior

| Project state | Result |
| --- | --- |
| Has `CLAUDE.md` / `AGENTS.md` | Loaded natively by DSH; the plugin does **not** create `DSH.md` |
| Has `DSH.md` / `dsh.md` | The plugin loads it into the model context |
| Has no instruction files | The plugin creates `DSH.md` and loads it |

### Install

With the `dsh` CLI (installs the package into the profile and registers its bundle):

```bash
dsh plugin --profile web add github:graduy/Deepseek-Harness-Dsh.md
```

Then open a **new** session. The plugin activates on `agent/session-start`, so it does not apply to sessions that were already open before installation.

Manual alternative — clone this repository, make the package resolvable by your profile, and add a row to `~/.dsh/profiles/<profile>/cordis.patch.yml`:

```yaml
- insert:
    - id: dsh-project-memory
      name: dsh-project-memory
```

### Template

When bootstrapped, `DSH.md` is created with these sections:

- **Project overview** — what the project does
- **Build, test, and run commands**
- **Code style and conventions**
- **Important notes**

### Notes

- The canonical filename is uppercase `DSH.md` (consistent with `AGENTS.md`/`CLAUDE.md`); lowercase `dsh.md` is also recognized on case-sensitive filesystems.
- Project root detection uses the `.git` marker; a directory without `.git` is treated as its own project root.

### License

MIT

---

<a id="chinese"></a>
## 中文

### 为什么需要它

DeepSeek Harness 已经原生支持自动加载 `AGENTS.md` 和 `CLAUDE.md`（`agent-instructions` 服务会从项目根目录到工作目录逐级读取）。本插件补齐了一流 `DSH.md` 体验所缺的两件事：

1. **自动加载 `DSH.md`** —— 在每次会话开始时读取项目里的 `DSH.md`（或小写 `dsh.md`），并把内容注入模型上下文。
2. **自动创建 `DSH.md`** —— 当一个项目*完全没有任何*指令文件时，在项目根目录创建一份 `DSH.md` 模板，让 Agent 始终有一个存放项目记忆的位置。

### 工作原理

在每次 `agent/session-start` 时，插件会：

1. 读取会话的工作目录（`cwd`）。
2. 向上查找项目根目录（第一个包含 `.git` 的目录；找不到则回退为 `cwd`）。
3. 在「项目根 → 工作目录」的目录链中扫描指令文件（`AGENTS.md`、`CLAUDE.md`、`DSH.md`/`dsh.md` 及其 `.local` 变体）。
4. 若存在 `DSH.md`，加载最具体的那一份；否则，若整条链中没有任何指令文件，就在项目根写入一份 `DSH.md` 模板。
5. 以 `<system-reminder>` 运行时上下文的形式，将会话各自的项目记忆注入模型。

### 行为一览

| 项目状态 | 结果 |
| --- | --- |
| 已有 `CLAUDE.md` / `AGENTS.md` | 由 DSH 原生加载；插件**不会**创建 `DSH.md` |
| 已有 `DSH.md` / `dsh.md` | 插件将其加载进模型上下文 |
| 没有任何指令文件 | 插件创建 `DSH.md` 并加载它 |

### 安装

使用 `dsh` 命令行（把包安装进 profile 并注册其 bundle）：

```bash
dsh plugin --profile web add github:graduy/Deepseek-Harness-Dsh.md
```

然后打开一个**新**会话。插件在 `agent/session-start` 触发，因此对安装前就已经打开的会话不生效。

手动方式 —— 克隆本仓库，让 profile 能解析到该包，然后在 `~/.dsh/profiles/<profile>/cordis.patch.yml` 中加上一行：

```yaml
- insert:
    - id: dsh-project-memory
      name: dsh-project-memory
```

### 模板内容

自动创建时，`DSH.md` 会包含以下小节：

- **项目概述** —— 项目是做什么的
- **构建、测试与运行命令**
- **代码风格与约定**
- **重要注意事项**

### 说明

- 规范文件名是大写 `DSH.md`（与 `AGENTS.md`/`CLAUDE.md` 一致）；在区分大小写的文件系统上，小写 `dsh.md` 也会被识别。
- 项目根目录通过 `.git` 标记识别；不含 `.git` 的目录会被视为独立项目根。

### 许可证

MIT
