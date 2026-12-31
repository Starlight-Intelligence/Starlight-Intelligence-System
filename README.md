<p align="center"><img src=".github/assets/hero.svg" width="100%" alt="Starlight Intelligence System"/></p>

# Starlight Intelligence System

**One memory for all your AI agents.** Tell Claude Code something once, and Cursor, Codex, Gemini CLI and OpenCode can find it too. It lives in plain text files on your own machine.

[![npm](https://img.shields.io/npm/v/@arcanea/starlight-intelligence-system?style=flat-square&labelColor=0d1117&color=7fffd4)](https://www.npmjs.com/package/@arcanea/starlight-intelligence-system)
[![protocol](https://img.shields.io/badge/SIP-v1.1.1-c084fc?style=flat-square&labelColor=0d1117)](SIP.md)
[![license](https://img.shields.io/badge/license-MIT-white?style=flat-square&labelColor=0d1117)](LICENSE)

## Start in a minute

You need Node 22 or 24. No account, no API key.

```bash
npx -y -p @arcanea/starlight-intelligence-system starlight init --vaults
```

This creates six vaults in `~/.starlight/vaults`, with a welcome note and a few public examples in them. Now connect the tools you use:

```bash
claude mcp add starlight -s user -- npx -y -p @arcanea/starlight-intelligence-system starlight-mcp
```

```bash
codex mcp add starlight -- npx -y -p @arcanea/starlight-intelligence-system starlight-mcp
```

```bash
gemini mcp add -s user starlight npx -- -y -p @arcanea/starlight-intelligence-system starlight-mcp
```

<details>
<summary><b>Cursor, and other clients that read <code>mcpServers</code></b></summary>

Cursor reads `~/.cursor/mcp.json`.

```json
{
  "mcpServers": {
    "starlight": {
      "command": "npx",
      "args": ["-y", "-p", "@arcanea/starlight-intelligence-system", "starlight-mcp"]
    }
  }
}
```

</details>

<details>
<summary><b>OpenCode</b></summary>

Add this to `~/.config/opencode/opencode.json`.

```json
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "starlight": {
      "type": "local",
      "command": ["npx", "-y", "-p", "@arcanea/starlight-intelligence-system", "starlight-mcp"]
    }
  }
}
```

</details>

Restart the tool, then try it. In one project, say:

> Remember in Starlight that we ship on Fridays before noon.

Open a different tool in a different folder and ask:

> Check Starlight: when do we ship?

OpenClaw, Hermes, source installs and fixes for common problems are in the [setup guide](docs/guides/MCP-SETUP-GUIDE.md).

> **Used an older config with `"--vault-dir", "~/.starlight/vaults"`?** Remove those two arguments. Versions up to 8.5.1 read `~` literally and keep a separate memory in each project, in a folder named `~`. The [setup guide](docs/guides/MCP-SETUP-GUIDE.md#recover-memories-from-a-folder-named-) shows how to get those entries back.

## What your agents remember

There are six vaults, each a JSONL file you can read, search with `grep`, edit and keep in Git.

| Vault | What goes in it | Example |
|---|---|---|
| Strategic | Decisions and the reasons behind them | "Open core beats premium tiers at this stage" |
| Technical | Patterns, stack choices, hard-won fixes | "Read a file before editing it" |
| Creative | Voice, taste, design rules | "Space Grotesk for display, Inter for body" |
| Operational | How you work | "Two worktrees at most" |
| Wisdom | Principles that hold across projects | "Memory that compounds is intelligence that grows" |
| Horizon | Where you want this to go | "Build what makes agents continuous" |

Agents use them through a local MCP server. They can search, add, confirm, retire and flag contradictions. Search is by keyword and tag, and entries nobody has confirmed for 30 days rank lower. It does not use embeddings. [All the `sis_*` tools](docs/guides/MCP-SETUP-GUIDE.md#tools) · [How the engine works](docs/MEMORY-ENGINE.md) · [Measured results, weak ones included](BENCHMARKS.md)

## Two layers, one repo

| | What it is | Take it when |
|---|---|---|
| **SIP** | The [Starlight Intelligence Protocol](SIP.md): an open contract for memory, attribution, commands and ownership between people who build together | You want the contract and your own implementation |
| **SIS** | This reference system: the memory server above, plus agents, skills and commands | You want something that runs |

They work separately. For the protocol alone, start with the [SIP quickstart](SIP-QUICKSTART.md) or the smaller [SIP kit](https://github.com/frankxai/starlight).

[![Built on SIP](https://starlightintelligence.org/badge/v1.1.1)](https://starlightintelligence.org/protocol)

## Go further

| You want to | Go to |
|---|---|
| See what works today and what is still a plan | [STATUS.md](STATUS.md) |
| Run the whole system, with agents and commands | [SETUP.md](SETUP.md) (about 30 minutes) |
| Browse the 154 agents | [Agent registry](agents/AGENT_REGISTRY.md); counts are dated in [`metrics/current.json`](metrics/current.json) |
| Turn a brief into a tested skill, agent or plugin | [Foundry](docs/architecture/STARLIGHT-INTELLIGENCE-FOUNDRY.md) |
| Design an agent around a real job | [Agent Designer](docs/architecture/STARLIGHT-AGENT-DESIGNER.md) |
| Form an alliance or start a vertical on SIP | [ALLIANCE.md](ALLIANCE.md), [VERTICALS.md](VERTICALS.md) |
| Run a full agent estate for an organization | [Estate workflow](docs/delivery/estate-army-commissioning-workflow.md) |
| Understand the architecture | [Architecture](docs/ARCHITECTURE.md) |

Related projects: [starlight-evals](https://github.com/Starlight-Intelligence/starlight-evals), [starlight-agent-skills](https://github.com/Starlight-Intelligence/starlight-agent-skills), [starlight-swarm](https://github.com/frankxai/starlight-swarm) and [Agentic Creator OS](https://github.com/frankxai/agentic-creator-os).

## Deploy Starlight Explorer

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FStarlight-Intelligence%2FStarlight-Intelligence-System&root-directory=site&project-name=starlight-explorer&repository-name=starlight-explorer)

This gives you your own copy of the public site in [`site/`](site/): the protocol, research, knowledge maps and public vaults. It is read-only and needs no secrets. Your memory, MCP server and agents stay on your machine. [What gets deployed](https://starlightintelligence.org/deploy)

## Build it with us

```bash
git clone https://github.com/Starlight-Intelligence/Starlight-Intelligence-System
cd Starlight-Intelligence-System
npm install
npm run build
npm test
```

Fixes, adapters, docs and protocol ideas are all welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md). Agents working in this repo should read [AGENTS.md](AGENTS.md) or [CLAUDE.md](CLAUDE.md) first.

This repository is the home for issues, pull requests and releases. It moved from `frankxai/Starlight-Intelligence-System` in November 2026, and the old address redirects here. The source is at 8.5.2, which is not on npm yet. [CHANGELOG.md](CHANGELOG.md) lists what changed.

## License

The code and the protocol documents are [MIT](LICENSE). Arcanea canon, if you build with it, is CC-BY-NC 4.0 and lives in its [own repository](https://github.com/frankxai/arcanea-ecosystem). "Built on SIP" is a claim that you use the protocol, so use it only when you do. Trademarks and attribution are covered in [NOTICE](NOTICE).

Starlight Intelligence is led by Frank Riemer in Amsterdam. [About](https://starlightintelligence.ai/about) · [Open source](https://starlightintelligence.ai/open-source) · [Community](https://starlightintelligence.ai/community)
