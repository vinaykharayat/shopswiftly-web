# shopswiftly.in

The ShopSwiftly website: plain HTML and CSS, one small script on the home page and Google Analytics, made from the files here. The app itself is a separate project.

## See it on your PC

```
npm install      (first time only)
npm run dev
```

Open http://localhost:4321. Refresh the page after every edit.

## Write a blog post

1. Copy a file in `content/blog/` and rename it. The name becomes the address: `cheapest-atta-in-pune.md` is `/blog/cheapest-atta-in-pune/`. Don't rename it once it is live.
2. Fill in the top block. `title` and `description` are what Google shows, so keep the title under about 60 letters and the description under about 155.
3. Write the post below it in Markdown: `## Heading`, `**bold**`, `- list item`, `[link text](https://…)`.
4. Give it a picture, which is also what people see when the link is shared. Draw it in `art/pictures.html` (copy one of the others), add the post's name to `POSTS` in `art/render.mjs`, and run `npm run art`. Then add `imageAlt:` (what it shows) and `imageCaption:` to the top block. A post without one is shared with the home page's picture.
   Other pictures go in `static/img/` and are used as `![what it shows](/img/name.webp)`.
5. While `draft: true` is there, the post shows only on your PC. Delete that line to publish it.

After changing a live post, add `updated: 2027-02-15` to the top block.

## Put it live

```
npm run deploy             (sends the site as it is on this PC; a few seconds)
npm run deploy -- undo     (back to the version before)
```

Posts marked as drafts are left out. The last five versions stay on the server, in `~/shopswiftly-website/www/releases`.

## The first time: taking shopswiftly.in over from the web app

```
node deploy/switch.mjs check     (looks only)
node deploy/switch.mjs go        (switches, tests 28 things, and switches back by itself if one fails)
node deploy/switch.mjs back      (gives the addresses back to the web app)
```

Right after `go`, purge the Cloudflare cache of both domains, or some visitors get a few old files for some hours. shop-swiftly.in then
forwards to shopswiftly.in, except for the pages and files listed in `deploy/nginx/site.conf`: the app needs those on the old address.

## Where things are

- `src/home.html`: the home page text. `src/layout.html`: header, footer and the tags in every page's head. `src/styles.css`: the look. Lemon always marks the best deal and tomato what the others charge on top, so use neither for decoration.
- `src/prices.mjs`: the real prices on the home page, taken from the Bengaluru post. `src/home.js` lets a visitor change the item and tick the list.
- `static/fonts/AnekLatin.woff2`: the one font, in all its weights and widths. It has the letters English needs and ₹. Another alphabet needs a new file, made from the full font at fonts.google.com/specimen/Anek+Latin.
- `privacy_policy.txt`: the policy. It is published as `/privacy/` and, for the app, as `/privacy-policy.txt`. While it still has `[BLANKS TO FILL IN]`, the live site keeps the policy from before, `privacy_policy.live.txt`. Fill them in and run `npm run deploy` to publish the new one.
- `app-ads.txt`, `static/ads.txt`: the AdMob and AdSense files.
- `static/flutter_service_worker.js`: clears the old web app out of returning visitors' browsers. Keep it.
- Google Analytics is in `build.mjs`. It runs on shopswiftly.in only, so your own visits at localhost are never counted. What it does is described in the privacy policy: change both together.
- `deploy/`: the server's settings and the two scripts above.
- `art/`: the drawings behind the post pictures and the link previews. `npm run art` makes the files.
- `npm run build` writes the live site to `dist/`.
