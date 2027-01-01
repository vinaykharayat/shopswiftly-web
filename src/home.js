// The two things on the home page that answer back. Both are complete in the HTML already, so without this file the page
// simply shows its first example.
const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
const still = matchMedia("(prefers-reduced-motion: reduce)");
const { items, SCALE } = JSON.parse($("#prices-data").textContent);

// Pick an item: every store slides to its new place on the same scale.
const board = $(".board"), lanes = $(".lanes", board);
const rows = new Map($$("li", lanes).map((li) => [li.dataset.store, li]));
function show(i) {
  const item = items[i], before = new Map($$("li:not([hidden])", lanes).map((li) => [li, li.offsetTop]));
  $$(".pick button", board).forEach((b, n) => b.setAttribute("aria-pressed", n === i));
  $(".say", board).textContent = item.say;
  $(".gap", board).textContent = `₹${item.gap}`;
  $(".which", board).textContent = `${item.name}. Bengaluru, ${item.day}.`;
  $(".missing", board).textContent = `Not seen in stock that day: ${item.missing.join(", ")}.`;
  const order = Object.entries(item.prices).sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]));
  for (const [store, li] of rows) li.hidden = !(store in item.prices);
  for (const [store, price] of order) {
    const li = rows.get(store), more = price - item.low;
    li.style.setProperty("--x", more / SCALE);
    li.classList.toggle("low", !more);
    $("b", li).textContent = `₹${price}`;
    $("small", li).textContent = more ? `₹${more} more` : "lowest";
    lanes.append(li);
  }
  if (still.matches) return;
  for (const [store] of order) {
    const li = rows.get(store), from = before.get(li);
    if (from === undefined) li.animate({ opacity: [0, 1] }, { duration: 260, easing: "ease-out" });
    else if (from !== li.offsetTop) li.animate({ transform: [`translateY(${from - li.offsetTop}px)`, "none"] }, { duration: 480, easing: "cubic-bezier(.2,.8,.2,1)" });
  }
}
$$(".pick button", board).forEach((b, i) => b.addEventListener("click", () => show(i)));

// Tick items on the list: the totals, and the answer, are worked out again.
const table = $(".basket table"), boxes = $$("input", table);
const names = $$("thead th[data-store]", table).map((th) => th.dataset.store);
const list = (a) => (a.length < 2 ? a[0] : `${a.slice(0, -1).join(", ")} and ${a.at(-1)}`);
function total() {
  const on = boxes.map((b) => b.checked), n = on.filter(Boolean).length;
  const sums = names.map((_, s) => {
    const have = $$(`td[data-s="${s}"]`, table).filter((td, r) => on[r] && td.dataset.p);
    return { found: have.length, sum: have.reduce((t, td) => t + Number(td.dataset.p), 0) };
  });
  // The store with the most of the list wins. Between equals, the lower total.
  const top = Math.max(...sums.map((t) => t.found)), best = Math.min(...sums.filter((t) => t.found === top).map((t) => t.sum));
  const win = sums.map((t) => n > 0 && t.found === top && t.sum === best);
  $$("tbody tr", table).forEach((tr, r) => tr.classList.toggle("off", !on[r]));
  $$("[data-s]", table).forEach((el) => el.classList.toggle("low", win[el.dataset.s]));
  $$("tfoot td", table).forEach((td, s) => {
    $("b", td).textContent = sums[s].found ? `₹${sums[s].sum}` : "–";
    $("small", td).textContent = n ? (sums[s].found === n ? (n === 1 ? "has it" : n === 2 ? "both" : `all ${n}`) : `${sums[s].found} of ${n}`) : "";
  });
  const won = names.filter((_, s) => win[s]), many = won.length > 1;
  $(".answer").textContent = !n ? "Tick an item to see the totals."
    : top === n ? `${list(won)} ${many ? "have" : "has"} ${n === 1 ? "it" : n === 2 ? "both" : `all ${n}`} for ₹${best}.`
    : `No store has all ${n}. ${list(won)} ${many ? "have" : "has"} ${top} for ₹${best}.`;
}
boxes.forEach((b) => b.addEventListener("change", total));
total(); // a browser can bring ticks back after "Back"
