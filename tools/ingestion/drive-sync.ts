/**
 * Drive Sync Pipeline — Starlight Ingestion Substrate
 *
 * Scans, synchronizes, and stages Google Drive downloads / folder drops
 * into `.intake/` and automatically passes them through `gdoc-converter`.
 *
 * Built on SIP — operational tier.
 */

import { readdirSync, statSync, copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve, join, basename, extname } from 'node:path';
import { convertGDocFile, type ConversionResult } from './gdoc-converter.js';

export interface SyncOptions {
  sourceDir: string;
  targetDir?: string;
  autoConvert?: boolean;
  dryRun?: boolean;
  preserveRaw?: boolean;
}

export interface SyncReport {
  scanned: number;
  transferred: number;
  converted: number;
  files: {
    source: string;
    target: string;
    vault?: string;
    status: 'synced' | 'converted' | 'skipped' | 'failed';
    error?: string;
  }[];
}

/**
 * Scan a directory for document drops (HTML, TXT, MD, PDF, DOCX).
 */
export function syncDriveFolder(options: SyncOptions): SyncReport {
  const source = resolve(options.sourceDir);
  const target = resolve(options.targetDir || resolve(process.cwd(), '.intake'));
  const rawTarget = join(target, 'raw');

  if (!existsSync(source)) {
    throw new Error(`Drive source directory does not exist: ${source}`);
  }

  if (!existsSync(rawTarget) && !options.dryRun) {
    mkdirSync(rawTarget, { recursive: true });
  }

  const entries = readdirSync(source);
  const report: SyncReport = {
    scanned: entries.length,
    transferred: 0,
    converted: 0,
    files: [],
  };

  const allowedExtensions = new Set(['.html', '.htm', '.txt', '.md', '.json', '.pdf']);

  for (const entry of entries) {
    const fullSourcePath = join(source, entry);
    const fileStat = statSync(fullSourcePath);

    if (fileStat.isDirectory()) {
      continue;
    }

    const ext = extname(entry).toLowerCase();
    if (!allowedExtensions.has(ext)) {
      continue;
    }

    const base = basename(entry, ext);
    const targetRawFile = join(rawTarget, entry);
    const convertedFile = join(target, `${base}.md`);

    try {
      if (!options.dryRun) {
        if (options.preserveRaw !== false) {
          copyFileSync(fullSourcePath, targetRawFile);
        }
      }
      report.transferred++;

      let vaultFound: string | undefined;

      if (options.autoConvert !== false && (ext === '.html' || ext === '.htm' || ext === '.txt')) {
        if (!options.dryRun) {
          const res = convertGDocFile(fullSourcePath, {
            prependFrontmatter: true,
            stripGoogleRedirects: true,
          });
          writeFileSync(convertedFile, res.markdown, 'utf-8');
          vaultFound = res.metadata.vault;
        }
        report.converted++;
        report.files.push({
          source: fullSourcePath,
          target: convertedFile,
          vault: vaultFound,
          status: 'converted',
        });
      } else {
        report.files.push({
          source: fullSourcePath,
          target: targetRawFile,
          status: 'synced',
        });
      }
    } catch (err: any) {
      report.files.push({
        source: fullSourcePath,
        target: targetRawFile,
        status: 'failed',
        error: err.message,
      });
    }
  }

  return report;
}

// ── CLI Runner ─────────────────────────────────────────────
if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('tools/ingestion/drive-sync.ts')) {
  const args = process.argv.slice(2);
  const sourceIdx = args.indexOf('--source');
  const sourcePath = sourceIdx !== -1 && args[sourceIdx + 1] ? args[sourceIdx + 1] : process.env.GOOGLE_DRIVE_SYNC_PATH;

  if (!sourcePath) {
    console.error('Usage: npx tsx tools/ingestion/drive-sync.ts --source <path-to-drive-folder> [--dry-run]');
    process.exit(1);
  }

  const dryRun = args.includes('--dry-run');
  const report = syncDriveFolder({
    sourceDir: sourcePath,
    dryRun,
  });

  console.log(`Drive Sync Complete: Scanned ${report.scanned}, Transferred ${report.transferred}, Converted ${report.converted}`);
  for (const item of report.files) {
    console.log(`  [${item.status.toUpperCase()}] ${basename(item.source)} -> ${basename(item.target)} (${item.vault || 'raw'})`);
  }
}
