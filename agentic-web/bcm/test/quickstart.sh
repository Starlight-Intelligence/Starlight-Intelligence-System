#!/usr/bin/env bash
# Runs QUICKSTART.md as a stranger would: an empty directory, one downloaded
# file, Node 20+, nothing else from this repo. A local web server stands in for
# the brand's host. Fails if any step fails or the run takes over 300 seconds.
#
#   bash agentic-web/bcm/test/quickstart.sh [path-or-url-of-dist/bcm.mjs]
set -euo pipefail
src="${1:-$(cd "$(dirname "$0")/.." && pwd)/dist/bcm.mjs}"
start=$(date +%s)
work="$(mktemp -d)"; server=""
trap '[[ -n "$server" ]] && kill "$server" 2>/dev/null; rm -rf "$work"' EXIT
cd "$work"

# Step 1. Get the CLI (one file).
if [[ "$src" == http* ]]; then curl -fsSL "$src" -o bcm.mjs; else cp "$src" bcm.mjs || { echo "no CLI at $src" >&2; exit 1; }; fi

# Step 2. Write a manifest for your brand.
node bcm.mjs init --name "Quickstart Bakery" --domain bakery.test

# Step 3. Put it at /.well-known/brand-context.json on your site.
mkdir -p site/.well-known && cp brand-context.json site/.well-known/brand-context.json
port=$(node -e 'const s=require("net").createServer().listen(0,()=>{console.log(s.address().port);s.close()})')
node -e '
const http=require("http"),fs=require("fs"),path=require("path");
http.createServer((q,r)=>{const f=path.join("site",decodeURIComponent(q.url.split("?")[0]));
 if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end();}
 r.writeHead(200,{"content-type":"application/json","access-control-allow-origin":"*"});fs.createReadStream(f).pipe(r);
}).listen(+process.argv[1],"127.0.0.1");' "$port" &
server=$!
for _ in $(seq 50); do curl -fs "http://127.0.0.1:$port/.well-known/brand-context.json" >/dev/null && break; sleep 0.1; done

# Stand-in for DNS: bakery.test resolves to the local server (test harness only).
cat > "$work/dns.cjs" <<'JS'
const dns = require("dns"), orig = dns.lookup;
dns.lookup = function (host, opts, cb) {
  if (host !== "bakery.test") return orig.apply(this, arguments);
  if (typeof opts === "function") { cb = opts; opts = {}; }
  return opts && opts.all ? cb(null, [{ address: "127.0.0.1", family: 4 }]) : cb(null, "127.0.0.1", 4);
};
JS
export NODE_OPTIONS="--require $work/dns.cjs"

# Step 4. Check what you serve.
node bcm.mjs check --url "http://bakery.test:$port"
node bcm.mjs check --url "http://bakery.test:$port" --json | node -e '
let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const r=JSON.parse(s);
 if(!r.ok||r.level!=="L1-discoverable"){console.error("expected PASS at L1, got",r.level);process.exit(1)}})'

# A manifest that names another host must fail S1.
node -e 'const f="site/.well-known/brand-context.json",m=JSON.parse(require("fs").readFileSync(f));m.brand.domains=["other.example"];require("fs").writeFileSync(f,JSON.stringify(m))'
if node bcm.mjs check --url "http://bakery.test:$port" --quiet; then echo "wrong host passed S1" >&2; exit 1; fi

elapsed=$(( $(date +%s) - start ))
echo "quickstart OK in ${elapsed}s"
(( elapsed <= 300 ))
