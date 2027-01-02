// cloudflare/worker.ts answers 404 before the one route that imports this can run.
const refuse = (): never => {
  throw new Error("not available on Workers");
};
export { refuse as execFileSync, refuse as mkdtempSync, refuse as rmSync, refuse as writeFileSync };
