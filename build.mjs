// Turns content/ and src/ into plain HTML and CSS in dist/. A visitor gets two scripts: Google Analytics, and src/home.js on
// the home page, which works the price board and the list. Both are already filled in here, so the page reads without it.
//   npm run build            the live site: posts marked `draft: true` are left out
//   npm run dev              local preview on http://localhost:4321, drafts included
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Marked } from "marked";
import { SCALE, basket, gaps, items } from "./src/prices.mjs";

const ROOT = dirname(fileURLToPath(import.meta.url));

export const SITE = {
  url: "https://shopswiftly.in",
  play: "https://play.google.com/store/apps/details?id=com.soartech.shopswiftly.shopswiftly",
  // Google Play passes this on to the app, so Google Analytics shows installs that came from the website.
  playFrom: "&amp;referrer=utm_source%3Dshopswiftly.in%26utm_medium%3Dwebsite",
  appStore: "https://apps.apple.com/in/app/shopswiftly-compare-e-marts/id6745510972", // India's App Store only
  email: "developer@shop-swiftly.in",
  impactVerification: "fca3ae26-f06c-4924-85ed-705ad912752d",
  profiles: ["https://www.instagram.com/shopswiftlyhq", "https://www.reddit.com/r/shopswiftlyhq", "https://www.linkedin.com/company/shopswiftlyhq"],
  analyticsId: "G-C6RSFPLFLC", // the "shopswiftly (web)" stream, which the web app reports to as well
};

const read = (...p) => readFileSync(join(ROOT, ...p), "utf8").replace(/\r\n/g, "\n");
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const jsonLd = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`;
const longDate = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const slugify = (s) => s.toLowerCase().replace(/<[^>]+>/g, "").replace(/&[a-z#0-9]+;/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** A picture's address changes with the picture, so browsers and social apps never keep showing an old one. */
const picture = (path) => `${path}?v=${createHash("sha256").update(readFileSync(join(ROOT, "static", path))).digest("hex").slice(0, 8)}`;
/** Width and height of a WebP file made by `npm run art`, so the page keeps its place free while the picture loads. */
const webpSize = (path) => {
  const b = readFileSync(join(ROOT, "static", path));
  const at = b.indexOf("VP8 ");
  if (at < 0) throw new Error(`${path}: make it with "npm run art"`);
  return `width="${b.readUInt16LE(at + 14) & 0x3fff}" height="${b.readUInt16LE(at + 16) & 0x3fff}"`;
};
const HOME_PICTURE = { src: "/og.png", alt: "Compare grocery prices in one search. One litre of coconut oil: JioMart ₹431, DMart ₹435, BigBasket ₹449, Flipkart ₹540." };

/** Headings get ids, so a section can be linked to. */
const markdown = (options = {}) =>
  new Marked({
    ...options,
    renderer: {
      heading({ tokens, depth }) {
        const html = this.parser.parseInline(tokens);
        return `<h${depth} id="${slugify(html)}">${html}</h${depth}>\n`;
      },
      table(token) {
        // Wide tables scroll inside their own box, never the page.
        const row = (cells, tag) => `<tr>${cells.map((c) => `<${tag}${c.align ? ` style="text-align:${c.align}"` : ""}>${this.parser.parseInline(c.tokens)}</${tag}>`).join("")}</tr>`;
        return `<div class="table-scroll" tabindex="0"><table><thead>${row(token.header, "th")}</thead><tbody>${token.rows.map((r) => row(r, "td")).join("")}</tbody></table></div>\n`;
      },
      ...options.renderer,
    },
  });

function readPosts(drafts) {
  const posts = readdirSync(join(ROOT, "content/blog")).filter((f) => f.endsWith(".md")).map((file) => {
    const m = read("content/blog", file).match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
    if (!m) throw new Error(`${file}: it must start with a --- block holding title, description and date`);
    const meta = Object.fromEntries(m[1].split("\n").filter((l) => l.trim()).map((l) => {
      const i = l.indexOf(":");
      if (i < 1) throw new Error(`${file}: can't read the line "${l}"`);
      return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^"(.*)"$/, "$1")];
    }));
    for (const key of ["title", "description", "date"]) if (!meta[key]) throw new Error(`${file}: "${key}" is missing`);
    for (const key of ["date", "updated"]) if (meta[key] && !/^\d{4}-\d{2}-\d{2}$/.test(meta[key])) throw new Error(`${file}: "${key}" must look like 2027-01-31`);
    const slug = file.replace(/\.md$/, "");
    if (slug !== slugify(slug)) throw new Error(`${file}: name it with small letters, numbers and hyphens only, since it becomes the address`);
    const image = `/img/blog/${slug}`;
    const drawn = existsSync(join(ROOT, "static", `${image}.png`));
    if (drawn !== Boolean(meta.imageAlt)) throw new Error(`${file}: a post's picture needs both "imageAlt" in the top block and static${image}.png`);
    return { ...meta, slug, image: drawn && image, draft: meta.draft === "true", path: `/blog/${slug}/`, body: m[2], minutes: Math.max(1, Math.round(m[2].split(/\s+/).length / 220)) };
  });
  return posts.filter((p) => drafts || !p.draft).sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));
}

// Runs on the real addresses only, so previews never count as visits. Europe, the UK and Switzerland get no cookies,
// and ad cookies and personalised ads are off everywhere (Google's script still sends its ad system a cookieless "visit
// began" signal). The privacy policy says all of this: change both together.
const NO_COOKIES_IN = "AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO GB CH".split(" ");
const analytics = `<script>
    if (/^(www\\.)?shop-?swiftly\\.in$/.test(location.hostname)) {
      window.dataLayer = [];
      function gtag() { dataLayer.push(arguments); }
      gtag("consent", "default", { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", analytics_storage: "granted" });
      gtag("consent", "default", { analytics_storage: "denied", region: ${JSON.stringify(NO_COOKIES_IN)} });
      gtag("js", new Date());
      gtag("config", "${SITE.analyticsId}", { allow_google_signals: false, allow_ad_personalization_signals: false });
      document.head.append(Object.assign(document.createElement("script"), { async: true, src: "https://www.googletagmanager.com/gtag/js?id=${SITE.analyticsId}" }));
    }
  </script>`;

function page({ path, title, description, body, head = "", type = "website", noindex = false, track = true, current = "", share = HOME_PICTURE }) {
  const nav = (href, label, key) => `<a href="${href}"${current === key ? ' aria-current="page"' : ""}>${label}</a>`;
  return read("src/layout.html")
    .replaceAll("{{title}}", () => esc(title))
    .replaceAll("{{description}}", () => esc(description))
    .replaceAll("{{canonical}}", () => SITE.url + path)
    .replaceAll("{{type}}", () => type)
    .replace("{{image}}", () => SITE.url + picture(share.src))
    .replace("{{imageAlt}}", () => esc(share.alt))
    .replaceAll("{{impact}}", () => SITE.impactVerification)
    .replaceAll("{{email}}", () => SITE.email)
    .replaceAll("{{year}}", () => String(new Date().getUTCFullYear()))
    .replace("{{styles}}", () => createHash("sha256").update(read("src/styles.css")).digest("hex").slice(0, 8)) // browsers keep the file until this changes
    .replace("{{robots}}", () => (noindex ? '<meta name="robots" content="noindex">' : '<meta name="robots" content="max-image-preview:large">'))
    .replace("{{nav}}", () => [nav("/#how", "How it works", "how"), nav("/#uae", "UAE", "uae"), nav("/blog/", "Blog", "blog")].join("\n        "))
    .replace("{{getApp}}", () => (path === "/" ? "" : '<a class="button small" href="/#get">Get the app</a>')) // the home page opens with its own
    .replace("{{head}}", () => head)
    .replace("{{analytics}}", () => (track ? analytics : ""))
    .replace("{{body}}", () => body);
}

const fill = (html) => html.replaceAll("{{play}}", SITE.play + SITE.playFrom).replaceAll("{{appStore}}", SITE.appStore).replaceAll("{{email}}", SITE.email);

// The home page's figures, drawn from src/prices.mjs. src/home.js redraws the first and the last when a visitor changes them.
const STORES = [...new Set(items.flatMap((i) => Object.keys(i.prices)))];
function boardHtml() {
  const [first] = items, by = (s) => first.prices[s] ?? Infinity;
  const rows = [...STORES].sort((a, b) => by(a) - by(b) || a.localeCompare(b)).map((store) => {
    const price = first.prices[store], more = price - first.low;
    return `<li data-store="${store}"${price ? `${more ? "" : ' class="low"'} style="--x:${more / SCALE}"` : " hidden"}><span>${store}</span> <span class="track"><i></i><span class="tag"><b>₹${price ?? ""}</b> <small>${more ? `₹${more} more` : "lowest"}</small></span></span></li>`;
  }).join("\n      ");
  return `<section class="board" aria-labelledby="board-h">
  <div class="wrap">
    <h2 id="board-h" aria-live="polite">Same <span class="say">${first.say}</span>, <span class="gap">₹${first.gap}</span> apart</h2>
    <p class="which">${first.name}. Bengaluru, ${first.day}.</p>
    <div class="pick" role="group" aria-label="Show another item">${items.map((i, n) => `<button type="button" aria-pressed="${n === 0}">${i.tab} <span>₹${i.gap}</span></button>`).join("")}</div>
    <ol class="lanes">
      ${rows}
    </ol>
    <p class="board-note"><span class="missing">Not seen in stock that day: ${first.missing.join(", ")}.</span> Prices are from the app, before delivery fees. They change daily and by area.</p>
  </div>
  <script type="application/json" id="prices-data">${JSON.stringify({ items, SCALE }).replace(/</g, "\\u003c")}</script>
  <noscript><style>.pick{display:none}</style></noscript>
</section>`;
}
const gapsHtml = () => `<ul class="gap-list">${gaps.map(([g, name, size]) => `<li style="--g:${g}"><b>₹${g}</b> <span>${name}, ${size}</span></li>`).join("")}</ul>`;
function basketHtml() {
  const sums = basket.stores.map((_, s) => basket.rows.map((r) => r[2][s]).filter((p) => p !== null)), n = basket.rows.length;
  const win = basket.stores.findIndex((_, s) => sums[s].length === n), low = (s) => (s === win ? ' class="low"' : "");
  const sum = (s) => sums[s].reduce((a, b) => a + b, 0);
  return `<div class="list">
    <p class="answer" aria-live="polite">${basket.stores[win]} has all ${n} for ₹${sum(win)}.</p>
    <table>
      <thead><tr><th scope="col">Milk</th>${basket.stores.map((name, s) => `<th scope="col" data-store="${name}" data-s="${s}"${low(s)}>${name}</th>`).join("")}</tr></thead>
      <tbody>${basket.rows.map(([name, size, prices]) => `
        <tr><th scope="row"><label><input type="checkbox" checked autocomplete="off"> <span>${name} <small>${size}</small></span></label></th>${prices.map((p, s) => `<td data-s="${s}"${p === null ? "" : ` data-p="${p}"`}${low(s)}>${p === null ? '<span class="none">no match</span>' : `₹${p}`}</td>`).join("")}</tr>`).join("")}</tbody>
      <tfoot><tr><th scope="row">Total</th>${sums.map((have, s) => `<td data-s="${s}"${low(s)}><b>₹${sum(s)}</b> <small>${have.length === n ? `all ${n}` : `${have.length} of ${n}`}</small></td>`).join("")}</tr></tfoot>
    </table>
    <p class="fine">Bengaluru, end of December 2026. Each store adds its own delivery and handling fees at checkout, so look at those before you split an order in two.</p>
  </div>`;
}

/** The post's own picture beside its name. The list right after an article goes without. */
const thumb = (p) => (p.image ? `<a class="post-thumb" href="${p.path}" tabindex="-1" aria-hidden="true"><img src="${picture(`${p.image}.webp`)}" ${webpSize(`${p.image}.webp`)} alt="" loading="lazy"></a>` : "");

const postList = (posts, level) => `<ol class="post-list">${posts.map((p) => `
  <li>
    ${thumb(p)}
    <p class="post-date"><time datetime="${p.date}">${longDate(p.date)}</time>${p.draft ? ' <b class="draft">Draft, not on the live site</b>' : ""}</p>
    <h${level}><a href="${p.path}">${esc(p.title)}</a></h${level}>
    <p>${esc(p.description)}</p>
  </li>`).join("")}
</ol>`;

/** The privacy policy is kept as plain text (the app links to that file); this is the same words as a page. */
function policyHtml(text) {
  const md = markdown({ tokenizer: { code: () => undefined, url: () => undefined } });
  // Lines indented by eight or more are address-style lines, one fact each.
  return md.parse(text
    .replace(/\]\((\S+)\n(\S+)\)/g, "]($1$2)") // a link whose address runs over two lines
    .replace(/^(\S.*)\n~{3,}$/gm, "### $1\n")
    .replace(/^(\S.*)\n\*{5,}$/gm, "#### $1\n")
    .replace(/^( {8,}\S.*)\n(?= {8,}\S)/gm, "$1  \n"));
}

/** The preview writes to its own folder, so a draft in it can never be uploaded with the live site. */
export function build({ drafts = false, into = "dist" } = {}) {
  const DIST = join(ROOT, into);
  const out = (path, text) => {
    const file = join(DIST, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
  };
  rmSync(DIST, { recursive: true, force: true });
  cpSync(join(ROOT, "static"), DIST, { recursive: true });
  out("styles.css", read("src/styles.css"));

  const posts = readPosts(drafts);
  const org = { "@type": "Organization", "@id": `${SITE.url}/#org`, name: "ShopSwiftly", url: `${SITE.url}/`, logo: `${SITE.url}/apple-touch-icon.png`, description: "ShopSwiftly is an app that compares grocery prices across delivery stores in India and the UAE.", email: SITE.email, sameAs: [SITE.play, SITE.appStore, ...SITE.profiles] };

  out("index.html", page({
    path: "/",
    title: "ShopSwiftly: compare grocery prices in India and the UAE",
    description: "See every store’s grocery price in one search: Blinkit, Zepto, Instamart, BigBasket and more in India, and Carrefour, noon and Amazon.ae in the UAE.",
    body: fill(read("src/home.html")).replace(/src="(\/img\/[^"?]+)"/g, (_, path) => `src="${picture(path)}"`)
      .replace("{{board}}", boardHtml).replace("{{gaps}}", gapsHtml).replace("{{basket}}", basketHtml)
      .replace("{{script}}", () => read("src/home.js")).replace("{{posts}}", () => posts.length
      ? `<section class="latest wrap" aria-labelledby="latest-h"><h2 id="latest-h">From the blog</h2>${postList(posts.slice(0, 3), 3)}</section>` : ""),
    head: jsonLd({
      "@context": "https://schema.org",
      "@graph": [org,
        { "@type": "WebSite", "@id": `${SITE.url}/#site`, name: "ShopSwiftly", url: `${SITE.url}/`, publisher: { "@id": org["@id"] } },
        { "@type": "MobileApplication", name: "ShopSwiftly", operatingSystem: "Android, iOS", applicationCategory: "ShoppingApplication", installUrl: SITE.play, offers: { "@type": "Offer", price: "0", priceCurrency: "INR" }, publisher: { "@id": org["@id"] } }],
    }),
  }));

  out("blog/index.html", page({
    path: "/blog/", current: "blog",
    title: "Grocery price guides | ShopSwiftly blog",
    description: "Plain guides to paying less for groceries in India and the UAE: pack sizes, delivery fees, and how prices differ between stores.",
    body: `<div class="wrap blog-index"><h1>Pay less for the same shopping</h1>${posts.length ? postList(posts, 2) : "<p>The first guides are being written. Until then, the app does the comparing for you.</p>"}</div>`,
  }));

  const md = markdown();
  for (const p of posts) {
    const others = posts.filter((o) => o !== p).slice(0, 2);
    const share = p.image ? { src: `${p.image}.png`, alt: p.imageAlt } : HOME_PICTURE;
    const figure = p.image ? `<figure class="post-picture">
    <picture>
      <source media="(max-width: 37rem)" srcset="${picture(`${p.image}-phone.webp`)}" ${webpSize(`${p.image}-phone.webp`)}>
      <img src="${picture(`${p.image}.webp`)}" ${webpSize(`${p.image}.webp`)} alt="${esc(p.imageAlt)}">
    </picture>${p.imageCaption ? `\n    <figcaption>${esc(p.imageCaption)}</figcaption>` : ""}
  </figure>` : "";
    out(`blog/${p.slug}/index.html`, page({
      path: p.path, current: "blog", type: "article", noindex: p.draft, share,
      title: p.title.length > 46 ? p.title : `${p.title} | ShopSwiftly`, description: p.description,
      head: jsonLd({
        "@context": "https://schema.org",
        "@graph": [
          { "@type": "BlogPosting", headline: p.title, description: p.description, datePublished: p.date, dateModified: p.updated || p.date, mainEntityOfPage: SITE.url + p.path, image: SITE.url + picture(share.src), inLanguage: "en", author: org, publisher: org },
          { "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Blog", item: `${SITE.url}/blog/` }, { "@type": "ListItem", position: 2, name: p.title, item: SITE.url + p.path }] }],
      }),
      body: `<article class="post wrap">
  <header>
    <p class="post-date"><a href="/blog/">Blog</a> <span aria-hidden="true">/</span> <time datetime="${p.date}">${longDate(p.date)}</time>${p.updated ? `, updated <time datetime="${p.updated}">${longDate(p.updated)}</time>` : ""} <span aria-hidden="true">/</span> ${p.minutes} min read${p.draft ? ' <b class="draft">Draft, not on the live site</b>' : ""}</p>
    <h1>${esc(p.title)}</h1>
    <p class="standfirst">${esc(p.description)}</p>
  </header>
  ${figure}
  <div class="prose">${md.parse(p.body)}</div>
  <aside class="post-cta"><p>ShopSwiftly searches every store at once and puts the lowest price first.</p><a class="button" href="/#get">Get the app</a></aside>
  ${others.length ? `<section class="more"><h2>Read next</h2>${postList(others, 3)}</section>` : ""}
</article>`,
    }));
  }

  // The app opens /privacy-policy.txt, so the text file keeps its address and /privacy/ is the readable version.
  // While the new policy still has [BLANKS], the live site keeps the one from before, privacy_policy.live.txt.
  const next = read("privacy_policy.txt");
  const waiting = /\[[A-Z][A-Z /-]+\]/.test(next);
  const policy = waiting && !drafts ? read("privacy_policy.live.txt") : next;
  if (waiting && !drafts) console.log("Privacy policy: the one from before. privacy_policy.txt still has blanks to fill in.");
  out("privacy-policy.txt", policy);
  out("app-ads.txt", read("app-ads.txt"));
  out("privacy/index.html", page({
    path: "/privacy/", title: "Privacy policy | ShopSwiftly",
    description: "What ShopSwiftly collects, why, who it is shared with, and how to have your data deleted.",
    body: `<div class="wrap prose legal">${policyHtml(policy)}</div>`,
  }));

  out("404.html", page({
    path: "/404.html", noindex: true, title: "Page not found | ShopSwiftly", description: "This page does not exist.",
    body: `<div class="wrap plain"><h1>This page isn’t here</h1><p>It may have moved, or the address may have a typo.</p><p><a class="button" href="/">Go to the home page</a> <a href="/blog/">Read the blog</a></p></div>`,
  }));

  // Where the payment page sends people back to. The app reads the address and closes the page itself. Anyone who does
  // see it is only told where to look, never that a payment worked: reaching an address proves nothing. Not counted in
  // Google Analytics, since the address can carry order details.
  for (const path of ["giftcard/success", "giftcard/failed", "recharge/success", "recharge/failed"]) {
    out(`${path}/index.html`, page({
      path: `/${path}/`, noindex: true, track: false, title: "Back to ShopSwiftly", description: "Return to the ShopSwiftly app to see your order.",
      body: `<div class="wrap plain"><h1>Go back to the ShopSwiftly app</h1><p>Your order and its current status are in the app, under your orders. If something looks wrong there, write to <a href="mailto:${SITE.email}">${SITE.email}</a>.</p></div>`,
    }));
  }

  const urls = [["/"], ["/blog/", posts[0]?.updated || posts[0]?.date], ...posts.filter((p) => !p.draft).map((p) => [p.path, p.updated || p.date]), ["/privacy/"]];
  out("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(([u, d]) => `  <url><loc>${SITE.url}${u}</loc>${d ? `<lastmod>${d}</lastmod>` : ""}</url>`).join("\n")}\n</urlset>\n`);
  const day = (d) => new Date(`${d}T00:00:00Z`).toUTCString();
  out("feed.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>\n<title>ShopSwiftly blog</title><link>${SITE.url}/blog/</link><description>Plain guides to paying less for groceries in India and the UAE.</description><language>en</language>\n<atom:link href="${SITE.url}/feed.xml" rel="self" type="application/rss+xml"/>\n${posts.filter((p) => !p.draft).map((p) => `<item><title>${esc(p.title)}</title><link>${SITE.url}${p.path}</link><guid>${SITE.url}${p.path}</guid><pubDate>${day(p.date)}</pubDate><description>${esc(p.description)}</description></item>`).join("\n")}\n</channel></rss>\n`);
  out("robots.txt", `User-agent: *\nAllow: /\n\nSitemap: ${SITE.url}/sitemap.xml\n`);
  return { posts };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { posts } = build({ drafts: process.argv.includes("--drafts") });
  console.log(`Built dist/ with ${posts.length} blog post${posts.length === 1 ? "" : "s"}.`);
}
