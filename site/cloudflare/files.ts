// Cloudflare build only. A Worker has no repository on disk, so the files the site reads with
// node:fs are bundled, and vite.config.mts points those imports here.
const bundled: Record<string, string> = {
  ...import.meta.glob<string>("../content/**/*.md", { query: "?raw", import: "default", eager: true }),
  ...import.meta.glob<string>(["../../SIP.md", "../../vault-registry.json", "../../public-vault/*"], {
    query: "?raw",
    import: "default",
    eager: true,
  }),
};

// Callers build paths from process.cwd(), which is site/. Look it up on each call: on Workers it
// differs between start-up and a request.
function find(path: string): string | undefined {
  const cwd = process.cwd().replace(/\/$/, "");
  if (path.startsWith(`${cwd}/`) && bundled[`../${path.slice(cwd.length + 1)}`] !== undefined) {
    return bundled[`../${path.slice(cwd.length + 1)}`];
  }
  const parent = cwd.slice(0, cwd.lastIndexOf("/") + 1) || "/";
  return path.startsWith(parent) ? bundled[`../../${path.slice(parent.length)}`] : undefined;
}

export const existsSync = (path: string) => find(path) !== undefined;

export function readFileSync(path: string): string {
  const text = find(path);
  if (text === undefined) throw Object.assign(new Error(`ENOENT: ${path} is not bundled`), { code: "ENOENT" });
  return text;
}

export const readFile = async (path: string) => readFileSync(path);

const readOnly = async (path: string): Promise<never> => {
  throw Object.assign(new Error(`EROFS: cannot write ${path} on Workers`), { code: "EROFS" });
};
export const appendFile = readOnly;
export const mkdir = readOnly;
export const promises = { readFile, appendFile, mkdir };

const fs = { existsSync, readFileSync, promises };
export default fs;
