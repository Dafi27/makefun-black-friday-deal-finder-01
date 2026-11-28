// Deal Beacon's front end: renders the deal board, the search and filters, the
// sort order and the per-deal detail page. All state lives in the URL hash, so a
// filtered view or a deal page is a link you can share. No network calls: the
// deals come from deals.js, bundled with the page.

import { deals, VERDICTS, discountOf, savingOf, CHECKED_DAY } from "./deals.js";

const app = document.getElementById("app");

function money(n) {
  return "$" + n.toFixed(2).replace(/\.00$/, "");
}

function readState() {
  const hash = location.hash || "#/";
  const [path, query] = hash.slice(2).split("?");
  const params = new URLSearchParams(query || "");
  return {
    path: path || "",
    q: params.get("q") || "",
    category: params.get("category") || "All",
    store: params.get("store") || "All",
    minOff: Number(params.get("minOff") || 0),
    verdict: params.get("verdict") || "All",
    sort: params.get("sort") || "discount",
  };
}

function stateLink(patch) {
  const s = { ...readState(), ...patch };
  const params = new URLSearchParams();
  if (s.q) params.set("q", s.q);
  if (s.category !== "All") params.set("category", s.category);
  if (s.store !== "All") params.set("store", s.store);
  if (s.minOff) params.set("minOff", String(s.minOff));
  if (s.verdict !== "All") params.set("verdict", s.verdict);
  if (s.sort !== "discount") params.set("sort", s.sort);
  const query = params.toString();
  return "#/" + (query ? "?" + query : "");
}

function filteredDeals(s) {
  const q = s.q.trim().toLowerCase();
  let list = deals.filter((d) => {
    if (s.category !== "All" && d.category !== s.category) return false;
    if (s.store !== "All" && d.store !== s.store) return false;
    if (discountOf(d) < s.minOff) return false;
    if (s.verdict !== "All" && d.verdict !== s.verdict) return false;
    if (q && !(d.title + " " + d.store + " " + d.category).toLowerCase().includes(q)) return false;
    return true;
  });
  const by = {
    discount: (a, b) => discountOf(b) - discountOf(a),
    saving: (a, b) => savingOf(b) - savingOf(a),
    price: (a, b) => a.price - b.price,
    name: (a, b) => a.title.localeCompare(b.title),
  };
  return list.sort(by[s.sort] || by.discount);
}

function optionList(values, current) {
  return values.map((v) => `<option value="${v}"${v === current ? " selected" : ""}>${v}</option>`).join("");
}

function dealCard(d) {
  const off = discountOf(d);
  const v = VERDICTS[d.verdict];
  return `
  <article class="card">
    <div class="card-top">
      <span class="badge">-${off}%</span>
      <span class="verdict verdict-${d.verdict}">${v.label}</span>
    </div>
    <h3><a href="#/deal/${d.id}">${d.title}</a></h3>
    <p class="meta">${d.store} &middot; ${d.category}</p>
    <p class="prices"><strong>${money(d.price)}</strong> <s>${money(d.was)}</s> <span class="save">save ${money(savingOf(d))}</span></p>
    <p class="evidence">${d.evidence}</p>
    <p class="checked">Checked ${d.checked.slice(0, 10)} &middot; ${d.source}</p>
    <p class="actions"><a class="btn" href="#/deal/${d.id}">Why this price?</a> <a class="btn btn-store" href="${d.url}" target="_blank" rel="noopener">See it at ${d.store} &nearr;</a></p>
  </article>`;
}

function renderBoard(s) {
  const list = filteredDeals(s);
  const categories = ["All", ...new Set(deals.map((d) => d.category))];
  const stores = ["All", ...new Set(deals.map((d) => d.store))];
  const best = deals.slice().sort((a, b) => discountOf(b) - discountOf(a))[0];
  const newLows = deals.filter((d) => d.verdict === "new-low").length;
  const avgOff = Math.round(deals.reduce((t, d) => t + discountOf(d), 0) / deals.length);

  app.innerHTML = `
  <section class="hero">
    <h1>Real Black Friday deals, checked today.</h1>
    <p>${deals.length} deals from ${stores.length - 1} stores, every price read on ${CHECKED_DAY} and marked with an honest verdict: a new low, a strong price, a solid deal, or a routine sale. No inflated was-prices, no guesswork.</p>
    <p class="stats"><strong>${newLows} new lows</strong> &middot; <strong>${avgOff}% average discount</strong> &middot; best cut: <strong>${best.title}, -${discountOf(best)}%</strong> at ${best.store}</p>
  </section>
  <section class="controls" aria-label="Search and filter deals">
    <label>Search <input id="q" type="search" value="${s.q.replace(/"/g, "&quot;")}" placeholder="Headphones, TV, LEGO&hellip;"></label>
    <label>Category <select id="category">${optionList(categories, s.category)}</select></label>
    <label>Store <select id="store">${optionList(stores, s.store)}</select></label>
    <label>At least <select id="minOff">
      ${[0, 25, 40, 50].map((n) => `<option value="${n}"${s.minOff === n ? " selected" : ""}>${n === 0 ? "any discount" : n + "% off"}</option>`).join("")}
    </select></label>
    <label>Verdict <select id="verdict">
      <option value="All"${s.verdict === "All" ? " selected" : ""}>All verdicts</option>
      ${Object.entries(VERDICTS).map(([k, v]) => `<option value="${k}"${s.verdict === k ? " selected" : ""}>${v.label}</option>`).join("")}
    </select></label>
    <label>Sort by <select id="sort">
      <option value="discount"${s.sort === "discount" ? " selected" : ""}>Biggest discount</option>
      <option value="saving"${s.sort === "saving" ? " selected" : ""}>Biggest saving ($)</option>
      <option value="price"${s.sort === "price" ? " selected" : ""}>Lowest price</option>
      <option value="name"${s.sort === "name" ? " selected" : ""}>Name A&ndash;Z</option>
    </select></label>
  </section>
  <p class="count" id="count">${list.length} of ${deals.length} deals</p>
  <section class="grid">${list.length ? list.map(dealCard).join("") : `<p class="empty">No deals match those filters. <a href="#/">Clear the filters</a>.</p>`}</section>`;

  const go = () => {
    location.hash = stateLink({
      q: document.getElementById("q").value,
      category: document.getElementById("category").value,
      store: document.getElementById("store").value,
      minOff: Number(document.getElementById("minOff").value),
      verdict: document.getElementById("verdict").value,
      sort: document.getElementById("sort").value,
    });
  };
  document.getElementById("q").addEventListener("input", (e) => {
    clearTimeout(window.__qTimer);
    window.__qTimer = setTimeout(go, 250);
  });
  for (const id of ["category", "store", "minOff", "verdict", "sort"]) {
    document.getElementById(id).addEventListener("change", go);
  }
}

function renderDetail(s) {
  const id = s.path.split("/")[1];
  const d = deals.find((x) => x.id === id);
  if (!d) {
    app.innerHTML = `<p class="empty">That deal is not on the board. <a href="#/">Back to all deals</a>.</p>`;
    return;
  }
  const off = discountOf(d);
  const v = VERDICTS[d.verdict];
  const same = deals.filter((x) => x.category === d.category && x.id !== d.id).slice(0, 3);
  app.innerHTML = `
  <p class="crumb"><a href="#/">&larr; All deals</a> &middot; ${d.category} &middot; ${d.store}</p>
  <article class="detail">
    <div class="card-top">
      <span class="badge badge-big">-${off}%</span>
      <span class="verdict verdict-${d.verdict}">${v.label} &mdash; ${v.note}</span>
    </div>
    <h1>${d.title}</h1>
    <p class="prices prices-big"><strong>${money(d.price)}</strong> <s>${money(d.was)}</s> <span class="save">you save ${money(savingOf(d))}</span></p>
    <p class="actions"><a class="btn btn-store" href="${d.url}" target="_blank" rel="noopener">See it at ${d.store} &nearr;</a></p>
    <h2>Is it really a deal?</h2>
    <p>${d.evidence}</p>
    <h2>How this price was checked</h2>
    <dl>
      <dt>Checked</dt><dd>${d.checked.replace("T", " ").replace("Z", " UTC")} (${CHECKED_DAY})</dd>
      <dt>Read in</dt><dd>${d.source}</dd>
      <dt>Store link</dt><dd><a href="${d.url}" target="_blank" rel="noopener">${d.store} search for this product</a></dd>
    </dl>
    <p class="fine">Prices can change or sell out. The sale price and the usual price above are the ones read at the check time; the discount is worked out from those two numbers, so it always adds up.</p>
    ${same.length ? `<h2>More ${d.category} deals</h2><section class="grid">${same.map(dealCard).join("")}</section>` : ""}
  </article>`;
}

function render() {
  const s = readState();
  if (s.path.startsWith("deal/")) renderDetail(s);
  else renderBoard(s);
  window.scrollTo(0, 0);
}

window.addEventListener("hashchange", render);
render();
