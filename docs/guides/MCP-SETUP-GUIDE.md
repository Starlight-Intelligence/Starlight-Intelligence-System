# Set up the Starlight memory server

Connect your coding agents to one shared memory. Each agent starts its own local copy of the server over stdio, and all of them read and write the same files in `~/.starlight/vaults`.

Checked on Linux on 31 December 2026 with Claude Code, Codex, Gemini CLI, OpenCode, OpenClaw and Hermes, using the npm package at 8.5.1.

## 1. Create your vaults

You need Node 22 or 24.

```bash
npx -y -p @arcanea/starlight-intelligence-system starlight init --vaults
```

This writes six JSONL files with a welcome note and a few public examples. Running it again leaves existing vaults alone. If you skip it, the server creates the vaults on its first start.

## 2. Connect each tool

### Claude Code

```bash
claude mcp add starlight -s user -- npx -y -p @arcanea/starlight-intelligence-system starlight-mcp
```

`-s user` makes it available in all your projects. To share it with a team through one repository, use `-s project`, which writes `.mcp.json`.

### Codex

```bash
codex mcp add starlight -- npx -y -p @arcanea/starlight-intelligence-system starlight-mcp
```

### Gemini CLI

```bash
gemini mcp add -s user starlight npx -- -y -p @arcanea/starlight-intelligence-system starlight-mcp
```

### OpenCode

Add this to `~/.config/opencode/opencode.json`:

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

### Cursor, Windsurf and Antigravity

The config below follows the same standard but has not been tested in these three apps. They read an `mcpServers` object. Cursor uses `~/.cursor/mcp.json` and Windsurf uses `~/.codeium/windsurf/mcp_config.json`. For Antigravity, add it through the app's MCP settings.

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

### OpenClaw

```bash
openclaw mcp set starlight '{"command":"npx","args":["-y","-p","@arcanea/starlight-intelligence-system","starlight-mcp"]}'
```

`openclaw mcp probe starlight` connects and counts the tools.

### Hermes

Hermes needs its MCP extra, `hermes-agent[mcp]`. Add this to `~/.hermes/config.yaml`, then run `hermes mcp test starlight`:

```yaml
mcp_servers:
  starlight:
    command: npx
    args: ["-y", "-p", "@arcanea/starlight-intelligence-system", "starlight-mcp"]
```

## 3. Check that it works

Restart the tool. In Claude Code, `claude mcp list` should show `starlight` as connected. Then ask your agent to remember something in Starlight, open a different tool in a different folder, and ask for it back.

To make agents use it without being asked, add this to your `CLAUDE.md` or `AGENTS.md`:

```markdown
## Shared memory
- Before a significant task, call `sis_search` for earlier decisions and lessons.
- When we decide something or learn something reusable, save it with `sis_append_entry`.
- When a saved fact turns out to be wrong, call `sis_invalidate`.
```

## Options

| Flag | What it does |
|---|---|
| `--vault-dir <path>` | Use another vault folder. Give the full path, such as `/home/ada/work-vaults` |
| `--no-seed` | Do not create vaults on first start |
| `--experimental` | Offer the [experimental tools](#experimental-tools) as well. From 8.5.2 |

### Telemetry

Telemetry is off, and your memories stay on your machine. If you use [Langfuse](https://langfuse.com) and want traces of tool calls, including what you save and search for, set `STARLIGHT_TELEMETRY=langfuse` in the server's `env` or in `~/.starlight/.env`, together with your Langfuse keys. Keys found in a project's `.env` never turn it on.

### Run it from source

Build the repository, then use `node` as the command and the full path to the server as its argument:

```bash
git clone https://github.com/Starlight-Intelligence/Starlight-Intelligence-System
cd Starlight-Intelligence-System
npm install
npm run build
claude mcp add starlight -s user -- node "$PWD/dist/mcp-server.js"
```

## Tools

| Tool | What it does |
|---|---|
| `sis_search` | Ranked keyword search with a tag boost. Hides expired entries and lowers ones unconfirmed for 30 days |
| `sis_vault_search` | Plain word-overlap search |
| `sis_recent_entries` | The newest entries, from one vault or all |
| `sis_stats` | Entry counts per vault |
| `sis_entry_types` | Accepted vaults, categories and confidence levels |
| `sis_append_entry` | Save a memory. It does not check for duplicates |
| `sis_confirm` | Mark an entry as still true today |
| `sis_invalidate` | Mark an entry as no longer true. It stays on disk |
| `sis_contradict` | Record that two entries disagree |
| `sis_stale` | Entries nobody has confirmed recently, oldest first |
| `sis_goal_status` | The active goal, its checklist and log |
| `sis_goal_update` | Change the status of one goal task |
| `sis_goal_log` | Add a line to the goal log |
| `sis_continuity_status` | Work recovered from imported sessions |
| `sis_continuity_import` | Verify and import one session bundle |

### Experimental tools

From 8.5.2, `--experimental` adds eleven more. They go beyond memory, and several return modelled results. Read the descriptions before you turn them on.

| Tool | What it does |
|---|---|
| `sis_queen_agent_inspect` | List terminal agent sessions on this machine |
| `sis_queen_agent_save` | Save a session's prompts and replies as a handover document, with secrets redacted |
| `sis_queen_agent_resume` | Write a prompt that continues a session |
| `sis_queen_agent_stop` | Stop a session's processes. Only reports what it would do unless you pass `dryRun: false` |
| `sis_queen_autonomic_cycle` | Return a sample report from the counts you pass in. It contacts nothing and leaves memory alone |
| `sis_teammates_list` | List teammate roles and their state |
| `sis_teammates_dispatch` | Send a task to a model provider if you have a key set, and possibly run code from the reply on your machine. Without a key, the reply is made up and marked synthetic |
| `sis_teammates_approve` | Approve or reject a waiting teammate action |
| `sis_marketplace_list` | List capability packs in the catalog |
| `sis_durability_anchor` | Compute a Merkle receipt locally. Nothing is uploaded or anchored |
| `sis_robot_continuity_dispatch` | Run a robot command through a safety model. No robot is connected |

`test/mcp-server-smoke.test.ts` fails if these tables and the running server disagree.

## Fix a problem

| What you see | What to do |
|---|---|
| No `sis_*` tools | Restart the client. Then run `npx -y -p @arcanea/starlight-intelligence-system starlight-mcp` in a terminal. It should print `MCP server started`; press Ctrl+C to stop it |
| Searches only return examples | Your agent has not saved anything yet, or your memories are in a folder named `~`. See below |
| Each project has its own memory | Same cause. See below |
| The client times out while starting the server behind a company proxy | Some clients, OpenClaw and Hermes among them, do not pass your proxy settings on. Add `HTTPS_PROXY` to the `env` of the server entry |
| You want it on several machines | Run a server on each and sync `~/.starlight/vaults` with a tool you trust. The server only speaks stdio, so it cannot be hosted at a URL |

### Recover memories from a folder named `~`

Earlier versions of this guide used `"--vault-dir", "~/.starlight/vaults"`. MCP clients do not turn `~` into your home folder, and versions up to 8.5.1 do not either, so the server created a folder literally named `~` inside whatever project you had open.

First remove those two arguments from your config. Then, in each affected project, copy across the entries you do not already have:

```bash
for f in "./~/.starlight/vaults/"*.jsonl; do
  to=~/.starlight/vaults/"$(basename "$f")"
  grep -v '"id":"sis_welcome_' "$f" | grep -vxFf "$to" >> "$to"
done
```

Check that your memories appear in a search before you delete anything. When you do delete the old folder, keep the quotes and the `./`, because `rm -r ~` would delete your home folder.

From 8.5.2 the server expands `~` itself and tells you at startup when it finds one of these folders.
