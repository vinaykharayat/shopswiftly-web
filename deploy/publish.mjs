// Puts the website live:  npm run deploy
// Goes back to the version before:  npm run deploy -- undo
// It uploads a new folder beside the old one and then points the server at it, so visitors never see half a site.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "../build.mjs";

export const HERE = dirname(fileURLToPath(import.meta.url));
// "shop-swiftly.in" is the server's name in ~/.ssh/config on this PC.
const SERVER = (process.env.SITE_SSH || "ssh shop-swiftly.in").split(" ");

/** Runs a script on the server and returns what it printed. */
export function server(script, input) {
  const r = spawnSync(SERVER[0], [...SERVER.slice(1), `set -eu\n${script}`], { input, stdio: [input === undefined ? "ignore" : "pipe", "pipe", "inherit"], maxBuffer: 1 << 26 });
  if (r.error) throw r.error;
  if (r.status !== 0) throw new Error(`The server stopped with an error (${r.status}).\n${r.stdout}`);
  return r.stdout.toString().trim();
}

/** A folder as one compressed file, ready to send. */
export function pack(folder, names = ["."]) {
  const tmp = mkdtempSync(join(tmpdir(), "site-"));
  const r = spawnSync("tar", ["-czf", "site.tgz", "-C", folder, ...names], { cwd: tmp, stdio: "inherit" });
  if (r.status !== 0) throw new Error("Could not pack the files.");
  const file = readFileSync(join(tmp, "site.tgz"));
  rmSync(tmp, { recursive: true });
  return file;
}

const POINT = (to) => `ln -sfn "${to}" www/next && mv -T www/next www/current`;

export function publish() {
  const { posts } = build(); // stops here if the privacy policy still has blanks
  const dist = join(HERE, "..", "dist");
  const files = readdirSync(dist, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).length;
  const id = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15);
  server(`cd ~/shopswiftly-website
new=www/releases/${id}
mkdir -p "$new"
tar -xzf - -C "$new"
chmod -R u=rwX,go=rX "$new"
test "$(find "$new" -type f | wc -l)" = ${files}
${POINT(`releases/${id}`)}
ls -1d www/releases/* | sort | head -n -5 | xargs -r rm -rf`, pack(dist));
  console.log(`Live: ${files} files, ${posts.length} blog post${posts.length === 1 ? "" : "s"}, version ${id}.`);
}

function undo() {
  console.log(server(`cd ~/shopswiftly-website
now=$(basename "$(readlink www/current)")
before=$(ls -1 www/releases | sort | awk -v n="$now" '$0 < n' | tail -1)
test -n "$before" || { echo "There is no earlier version."; exit 1; }
${POINT("releases/$before")}
echo "Live again: version $before (was $now)."`));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try { process.argv[2] === "undo" ? undo() : publish(); } catch (e) { console.error(e.message); process.exit(1); }
}
