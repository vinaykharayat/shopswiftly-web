// Moves shopswiftly.in and shop-swiftly.in from the web app to this website, once.
//   node deploy/switch.mjs check   looks only, changes nothing
//   node deploy/switch.mjs go      switches, tests every important address, and switches back by itself if one fails
//   node deploy/switch.mjs back    gives the addresses back to the web app (which keeps running all along)
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { HERE, pack, publish, server } from "./publish.mjs";
import { SITE, build } from "../build.mjs";

const CURL = (process.env.SITE_CURL || "curl").split(" ");
const route = (mode) => server(`python3 - ${mode}`, readFileSync(join(HERE, "route.py")));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Asks for an address without following redirects. */
function get(url) {
  const r = spawnSync(CURL[0], [...CURL.slice(1), "-s", "-m", "12", "-D", "-", url], { maxBuffer: 1 << 26 });
  const text = r.stdout.toString(), cut = text.indexOf("\r\n\r\n"), head = text.slice(0, cut);
  return { status: Number(head.match(/^HTTP\/\S+ (\d+)/)?.[1] || 0), to: head.match(/^location: (.*?)\r?$/im)?.[1] || "", body: text.slice(cut + 4) };
}

const NEW = "https://shopswiftly.in", OLD = "https://shop-swiftly.in";
const page = (url, has) => [url, (r) => r.status === 200 && r.body.includes(has)];
const moved = (url, to) => [url, (r) => r.status === 301 && r.to === to];
const PAID = "Go back to ShopSwiftly.";
const MUST = [
  page(`${NEW}/`, SITE.impactVerification), page(`${NEW}/`, SITE.analyticsId), page(`${NEW}/blog/`, "Pay less for the same shopping."),
  page(`${NEW}/privacy/`, "SoarTech"), page(`${NEW}/sitemap.xml`, "<urlset"), page(`${NEW}/robots.txt`, "Sitemap:"),
  [`${NEW}/nothing-here`, (r) => r.status === 404 && r.body.includes("This shelf is empty.")],
  moved(`${NEW}/privacy`, "/privacy/"),
  ...[NEW, OLD].flatMap((d) => [page(`${d}/privacy-policy.txt`, "Last updated:"), page(`${d}/ads.txt`, "google.com"), page(`${d}/app-ads.txt`, "google.com"),
    ...["giftcard/success", "giftcard/failed", "recharge/success", "recharge/failed"].map((p) => page(`${d}/${p}?order=test`, PAID))]),
  moved(`${OLD}/`, `${NEW}/`), moved(`${OLD}/blog/?a=1`, `${NEW}/blog/?a=1`),
  moved("http://shopswiftly.in/", `${NEW}/`), moved("http://app.shopswiftly.in/", "https://app.shopswiftly.in/"),
  page("https://app.shopswiftly.in/", "flutter_bootstrap.js"), page("https://api.shop-swiftly.in/getComparisonConfig", "{"),
];

async function works(seconds) {
  const until = Date.now() + seconds * 1000;
  for (let left = MUST; ;) {
    left = left.filter(([url, ok]) => !ok(get(url)));
    if (!left.length || Date.now() > until) return left.map(([url]) => url);
    await sleep(2000);
  }
}

const SETUP = `cd ~
docker network inspect shopswiftly-frontend_default > /dev/null
test -f shopswiftly-frontend/traefik_conf/dynamic_conf.yml
python3 -c "import yaml"
echo "Server ready. Website folder: $(test -d shopswiftly-website && echo there already || echo will be created). Free space: $(df -h . | awk 'END{print $4}')."`;

async function go() {
  console.log(server(SETUP));
  build(); // a mistake in the files stops everything before the server is touched
  server("mkdir -p ~/shopswiftly-website/www/releases && tar -xzf - -C ~/shopswiftly-website", pack(HERE, ["docker-compose.yml", "nginx"]));
  publish();
  // Still private: nobody is sent here until the route is added.
  console.log(server(`cd ~/shopswiftly-website
docker compose up -d --quiet-pull 2>&1 | tail -1
sleep 2
docker exec shopswiftly-website nginx -t 2>&1 | tail -1
docker exec shopswiftly-website nginx -s reload 2>/dev/null
traefik=$(docker ps --filter label=com.docker.compose.project=shopswiftly-frontend --filter label=com.docker.compose.service=reverse-proxy --format '{{.Names}}' | head -1)
docker exec "$traefik" wget -qO- --header "Host: shopswiftly.in" http://shopswiftly-website/ | grep -q "${SITE.impactVerification}"
echo "The website answers inside the server."`));
  console.log(route("on"));
  const bad = await works(40);
  if (!bad.length) return console.log(`Switched. All ${MUST.length} checks passed.`);
  console.log(route("off"));
  throw new Error(`These did not answer as they should, so the web app has the addresses back:\n  ${bad.join("\n  ")}`);
}

const mode = process.argv[2];
try {
  if (mode === "check") { console.log(server(SETUP)); console.log(route("check")); build(); console.log("The website builds. Ready to switch."); }
  else if (mode === "go") await go();
  else if (mode === "back") console.log(route("off"));
  else throw new Error("Say check, go or back.");
} catch (e) { console.error(e.message); process.exit(1); }
