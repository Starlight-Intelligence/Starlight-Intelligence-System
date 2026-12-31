import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

/**
 * Expand a leading `~`. MCP clients start servers without a shell, so nothing
 * else expands it. `~user` is left as written.
 */
export function expandHome(path: string, home: string = homedir()): string {
  if (path === '~') return home;
  if (path.startsWith('~/') || path.startsWith('~\\')) return join(home, path.slice(2));
  return path;
}

/**
 * Versions before 8.5.2 take `~` literally and write vaults to `<cwd>/~/.starlight/vaults`.
 * Return that folder if it exists, so its owner can move the entries.
 */
export function findStrayVaultDir(cwd: string = process.cwd()): string | null {
  const stray = join(cwd, '~', '.starlight', 'vaults');
  return existsSync(stray) ? stray : null;
}
