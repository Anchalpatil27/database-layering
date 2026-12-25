const $ = (s) => document.querySelector(s);
const repo = "https://github.com/Anchalpatil27/database-layering";
const layers = [
  [
    "Single Database",
    "single-db",
    "Open a new connection for every request to a single PostgreSQL database.",
    "Simple to operate, but opening a connection for each query adds work.",
  ],
  [
    "Connection Pooling",
    "connection-pooling",
    "Borrow a reusable connection instead of opening one for every query.",
    "A bounded pool reduces setup work. When every connection is busy, new requests wait.",
  ],
  [
    "Read Cache",
    "read-cache",
    "Serve repeated reads from Redis to reduce database load and latency.",
    "A first read fills the cache. A write invalidates the cached value so the next read fetches fresh data.",
  ],
  [
    "Read Replicas",
    "read-replicas",
    "Direct writes to a primary and move read traffic to a replica.",
    "Replication takes time. A read immediately after a write may still return the previous value.",
  ],
  [
    "DB Sharding",
    "db-sharding",
    "Route a key to one of three PostgreSQL shards using its hash.",
    "MD5(key) modulo 3 chooses the shard. Change the key to see which shard serves it.",
  ],
  [
    "Multi-Tier Cache",
    "multi-tier-cache",
    "Check process memory before Redis, then fall back to PostgreSQL.",
    "The local cache expires in 60 seconds. The shared tier keeps entries for five minutes.",
  ],
  [
    "Write Buffering",
    "write-buffering",
    "Queue writes so a worker can save them outside the request path.",
    "An acknowledged write may still be waiting in the queue. A worker failure can delay persistence.",
  ],
  [
    "CQRS",
    "cqrs",
    "Separate the command store from the read model using events.",
    "A projector updates the read model asynchronously. Queries can lag behind commands.",
  ],
  [
    "Polyglot Persistence",
    "polyglot-persistence",
    "Send transactional records to PostgreSQL and documents to MongoDB.",
    "Each data type has a separate namespace. Switching stores can return different values for the same key.",
  ],
  [
    "Global Distribution",
    "global-distributed",
    "Route requests to a regional data store close to the visitor.",
    "Choose a region to explore isolated regional data. This demo does not replicate between regions.",
  ],
  [
    "Enterprise Grade",
    "enterprise-grade",
    "Protect a sharded data layer with request limits and a circuit breaker.",
    "The model limits each tab to five operations every ten seconds. Open the circuit to see requests fail fast.",
  ],
];
const paths = {
  boxes: "M12 3 2 8l10 5 10-5-10-5ZM2 12l10 5 10-5M2 16l10 5 10-5",
  chart: "M4 20V10m7 10V4m7 16v-7",
  book: "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14",
  github:
    "M9 21v-3c-4 1-4-2-6-2m12 5v-4q0-1-1-2c5-.5 7-4 5-8l0-4-4 1q-3-1-6 0L5 3l0 4c-2 4 0 7.5 5 8q-1 1-1 2",
  up: "M5 19 18 6M7 6h11v11",
  right: "m9 6 6 6-6 6",
  code: "m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16",
  replay: "M3 10a9 9 0 1 1 2 8M3 4v6h6",
  expand: "M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6",
  info: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v5m0-9v.5",
  flow: "M9 3h6v5H9zM3 16h6v5H3zm12 0h6v5h-6zM12 8v4m-6 4v-4h12v4",
  terminal: "M3 4h18v16H3zM7 9l3 3-3 3m6 0h4",
  play: "M6 4v16l13-8Z",
  close: "M5 5l14 14M5 19 19 5",
  pulse: "M2 12h5l3-9 4 18 3-9h5",
  arrow: "M4 12h16m-6-6 6 6-6 6",
};
function icon(k, s = 18) {
  return `<svg width="${s}" height="${s}" viewBox="0 0 24 24" stroke="currentColor" stroke-width="${k === "chart" ? 2.6 : 1.8}" stroke-linecap="round" stroke-linejoin="round" fill="${k === "play" ? "currentColor" : "none"}" aria-hidden="true"><path d="${paths[k]}"/></svg>`;
}
document
  .querySelectorAll("[data-icon]")
  .forEach((el) => el.insertAdjacentHTML("afterbegin", icon(el.dataset.icon)));
const sql = initSqlJs({ locateFile: (f) => "vendor/" + f }).catch(() => null);
const benchmarks = fetch("measurements.json")
  .then((r) => r.json())
  .catch(() => null);
const main = $("#main"),
  dialog = $("#dialog");
let level = 2,
  mode = "Read",
  db,
  snapshot,
  region = 0,
  broken = false,
  requestTimes = [],
  generation = 0;
let cache = new Map(),
  memory = new Map(),
  hits = 0,
  reads = 0,
  ops = 0,
  pending = 0,
  last = null;
const cached = [2, 3, 4, 5, 6, 8, 9];
const zones = ["US East", "EU West", "Asia Pacific"];
function shard(key, n) {
  return Number(BigInt("0x" + md5(key)) % BigInt(n));
}
function store(key) {
  if (level === 4) return shard(key, 3);
  if (level === 10) return shard(key, 2);
  return region;
}
function tableKey(key) {
  return store(key) + ":" + key;
}
function insert(k, v) {
  db.run("INSERT OR REPLACE INTO records VALUES (?,?)", [k, v]);
}
function read(k) {
  const row = db.exec("SELECT value FROM records WHERE key=?", [k]);
  return row.length ? row[0].values[0][0] : null;
}
function reset(SQL) {
  db?.close();
  db = new SQL.Database();
  db.run("CREATE TABLE records(key TEXT PRIMARY KEY, value TEXT NOT NULL)");
  cache.clear();
  memory.clear();
  pending = hits = reads = ops = 0;
  last = null;
  requestTimes = [];
  broken = false;
  region = 0;
  for (const [k, v] of [
    ["user:42", "Anchal Patil"],
    ["user:17", "Alex Morgan"],
    ["product:1", "Mechanical keyboard"],
  ]) {
    if (level === 8 || level === 9)
      for (let i = 0; i < (level === 9 ? 3 : 2); i++) insert(i + ":" + k, v);
    else insert(tableKey(k), v);
  }
  snapshot = level === 0 ? db.export() : null;
}
function route(key, write) {
  const client = ["client", "Client", "Request"],
    api = ["api", "FastAPI", "API server"],
    pg = ["db", "PostgreSQL", "Database"],
    redis = ["cache", "Redis", "Read cache"];
  const core = [client, api];
  const bucket = ["db", "Shard " + store(key), "PostgreSQL"];
  switch (level) {
    case 0:
      return [...core, pg];
    case 1:
      return [...core, ["pool", "Pool", "Connections"], pg];
    case 2:
      return [
        ...core,
        ...(write ? [pg, ["cache", "Redis", "Invalidate"]] : [redis, pg]),
      ];
    case 3:
      return [
        ...core,
        ...(write ? [] : [redis]),
        ["db", write ? "Primary" : "Replica", "PostgreSQL"],
      ];
    case 4:
      return [...core, ...(write ? [] : [redis]), bucket];
    case 5:
      return write
        ? [...core, pg, ["cache", "Caches", "Invalidate"]]
        : [
            ...core,
            ["pool", "Memory", "L1 cache"],
            ["cache", "Redis", "L2 cache"],
            pg,
          ];
    case 6:
      return write
        ? [
            ...core,
            ["queue", "Queue", "Redis"],
            ["pool", "Worker", "Flush"],
            pg,
          ]
        : [...core, redis, pg];
    case 7:
      return write
        ? [
            ...core,
            ["db", "Write DB", "Command"],
            ["queue", "Events", "Projection"],
            ["db", "Read DB", "Query"],
          ]
        : [...core, ["db", "Read DB", "Query"]];
    case 8:
      return [
        ...core,
        ...(write ? [] : [redis]),
        region ? ["doc", "MongoDB", "Document"] : pg,
      ];
    case 9:
      return [
        client,
        ["api", "Router", zones[region]],
        ...(write ? [] : [redis]),
        ["db", "Regional DB", "PostgreSQL"],
      ];
    case 10:
      return [
        client,
        ["api", "Gateway", "Rate limit"],
        ["pool", "Circuit", broken ? "Open" : "Closed"],
        bucket,
      ];
  }
}
function drawing(wide = false) {
  const nodes = route($("#key").value, mode === "Write");
  const n = nodes.length,
    width = 100 / n;
  const mobile = innerWidth <= 540;
  return (
    `<div class="canvas ${n > 4 ? "many" : ""}">` +
    nodes
      .map(([type, name, caption], i) => {
        const gap = mobile ? 0.21 : 0.34;
        const inset = mobile ? 1 : 3;
        const span = (width * (100 - 2 * inset)) / 100;
        return (
          `<button class="node" data-index="${i}" aria-label="About ${name}">${machine(type, (wide ? "w" : "p") + i)}<b>${name}</b><small>${caption}</small></button>` +
          (i === n - 1
            ? ""
            : `<span class="link" style="left:${inset + (i + 1 - gap / 2) * span}%;width:${gap * span}%"><i style="animation-delay:-${i * 0.65}s"></i></span>`)
        );
      })
      .join("") +
    "</div>"
  );
}
function redraw() {
  $("#drawing").innerHTML = drawing();
  const key = $("#key").value;
  const write = mode === "Write";
  $("#note").textContent =
    last?.note ||
    (level === 2
      ? write
        ? "A write updates PostgreSQL and removes the old value from Redis."
        : "On a cache miss, FastAPI reads from PostgreSQL and stores the result in Redis."
      : layers[level][3]);
  if (level === 4)
    $("#note").textContent =
      "Hash route: " +
      key +
      " → Shard " +
      store(key) +
      " of 0, 1, 2. " +
      (last?.note || "Try another key to change the route.");
  markPath($("#drawing"));
}
function markPath(el) {
  const end = last?.end ?? 99;
  el.querySelectorAll(".node").forEach((n, i) =>
    n.classList.toggle("dim", i > end),
  );
  el.querySelectorAll(".link").forEach((n, i) =>
    n.classList.toggle("off", i >= end),
  );
}
let animation = 0;
function replay() {
  const token = ++animation;
  const nodes = document.querySelectorAll("#drawing .node");
  nodes.forEach((el, i) => {
    el.classList.remove("lit");
    if (i <= (last?.end ?? 99))
      setTimeout(() => {
        if (token !== animation) return;
        el.classList.add("lit");
        setTimeout(() => {
          if (token === animation) el.classList.remove("lit");
        }, 460);
      }, i * 360);
  });
}
function cachedValue(map, k) {
  const entry = map.get(k);
  return entry && entry.expiry > Date.now() ? entry.value : null;
}
function run(event) {
  event.preventDefault();
  if (!db) return;
  const key = $("#key").value,
    k = tableKey(key),
    write = mode === "Write",
    v = $("#value").value;
  const start = performance.now();
  let status, note, end, result;
  const now = Date.now();
  requestTimes = requestTimes.filter((t) => now - t < 10000);
  if (level === 10 && (broken || requestTimes.length >= 5)) {
    last = {
      end: broken ? 2 : 1,
      note: broken
        ? "Circuit open. Close it to restore traffic."
        : "Rate limit reached. Wait ten seconds before retrying.",
    };
    $("#output").textContent = last.note;
    redraw();
    replay();
    return;
  }
  requestTimes.push(now);
  if (level === 0) {
    const Database = db.constructor;
    db.close();
    db = new Database(snapshot);
  }
  if (write) {
    const save = () => {
      insert(k, v);
      cache.delete(k);
      memory.delete(k);
    };
    if ([3, 6, 7].includes(level)) {
      const token = generation;
      status = level === 6 ? "Queued" : "Accepted";
      note =
        "The read model will update in two seconds. Read now to check for stale data.";
      pending++;
      setTimeout(() => {
        if (token !== generation) return;
        save();
        pending--;
        stats();
      }, 2000);
    } else {
      save();
      status = "Saved";
      note = cached.includes(level)
        ? "Cached copies invalidated. Read again to fetch the new value."
        : "Saved in this tab. Switch to Read to retrieve the value.";
    }
    if (level === 0) snapshot = db.export();
    result = v;
  } else {
    reads++;
    const hot = level === 5 ? cachedValue(memory, k) : null;
    result = hot ?? cachedValue(cache, k);
    if (result !== null) {
      hits++;
      status = hot !== null ? "L1 hit" : level === 5 ? "L2 hit" : "Cache hit";
      end = hot !== null ? 2 : level === 5 ? 3 : 2;
      note =
        "Cache hit. The cached value answered this read without a database query.";
    } else {
      result = read(k);
      status =
        result === null
          ? "Not found"
          : cached.includes(level)
            ? "Cache miss"
            : "Database read";
      note =
        result === null
          ? "No record found. Write a value for this key first."
          : cached.includes(level)
            ? "Cache miss. The database returned the value. Read the same key again for a cache hit."
            : level === 0
              ? "A new SQLite connection served this read."
              : "The database served this request. " + layers[level][3];
      if (result !== null && cached.includes(level))
        cache.set(k, { value: result, expiry: now + 300000 });
    }
    if (level === 5 && result !== null)
      memory.set(k, { value: result, expiry: now + 60000 });
  }
  ops++;
  last = { note, end };
  const time = performance.now() - start;
  $("#output").innerHTML =
    "<strong></strong> · <span></span><br>key &nbsp; <em></em><br>value <em></em>";
  $("#output strong").textContent = status;
  $("#output span").textContent =
    (time < 0.01 ? "<0.01" : time.toFixed(2)) + " ms · browser";
  $("#output em").textContent = key;
  $("#output em:last-child").textContent = JSON.stringify(result);
  stats();
  redraw();
  replay();
}
function stats() {
  $("#stats").textContent =
    ops +
    " quer" +
    (ops === 1 ? "y" : "ies") +
    (cached.includes(level)
      ? " · " +
        hits +
        " cache hit" +
        (hits === 1 ? "" : "s") +
        (reads ? " (" + Math.round((hits / reads) * 100) + "%)" : "")
      : "") +
    (pending ? " · " + pending + " pending" : "");
}
const source = (i) => repo + "/tree/main/l" + i + "-" + layers[i][1];
function modal(title, body, wide = false) {
  dialog.className = wide ? "wide" : "";
  dialog.innerHTML = `<div class="spread"><h2>${title}</h2><button aria-label="Close" onclick="dialog.close()">${icon("close")}</button></div>${body}`;
  if (!dialog.open) dialog.showModal();
}
dialog.onclick = (e) => {
  if (e.target === dialog && e.clientX < dialog.getBoundingClientRect().left)
    dialog.close();
};
function inspect(i) {
  const [kind, name, caption] = route($("#key").value, mode === "Write")[i];
  const description = {
    client:
      "The client submits a key to read, or a key and value to write. In this playground all data stays in this tab.",
    api: "The Python service validates input and coordinates the request. The browser models that routing locally.",
    cache:
      "Redis stores temporary copies of records. A cache miss requires a trip to the database. This sandbox models Redis with an expiring map.",
    db: "This represents a PostgreSQL store. The sandbox uses a temporary SQLite database and parameterized queries.",
    pool: "This intermediate layer changes how traffic reaches the database.",
    queue:
      "This step separates the time a write is accepted from when its result becomes visible to readers.",
    doc: "MongoDB stores documents in the backend. The sandbox models a separate document namespace with string values.",
  };
  modal(
    name + " · " + caption,
    `<p>${description[kind]}</p><p>${layers[level][3]}</p><a class="textlink" href="${source(level)}" target="_blank" rel="noopener">Explore layer source ↗</a>`,
  );
}
document.addEventListener("click", (e) => {
  const node = e.target.closest(".node");
  if (node) inspect(+node.dataset.index);
});
function options() {
  if (level === 9 || level === 8)
    return `<label>Target<select id="target">${(level === 9 ? zones : ["Transaction", "Document"]).map((x) => "<option>" + x + "</option>").join("")}</select></label>`;
  if (level === 10)
    return '<label><input style="width:auto;height:auto" id="breaker" type="checkbox"> Open circuit</label>';
  return "";
}
function playground(token) {
  const [title, , desc] = layers[level];
  mode = "Read";
  last = null;
  main.className = "wrap lab";
  main.innerHTML = `<aside class="card"><h2>Architecture layers</h2>
 <div class="layers">${layers.map(([name], i) => `<a href="#l${i}" ${i === level ? 'class="selected" aria-current="page"' : ""}><span class="level">L${i}</span>${name}${i === level ? icon("right", 16) : ""}</a>`).join("")}</div>
 <div class="about"><a class="row" href="#guide">${icon("info", 16)} How it works</a></div></aside>
 <section style="min-width:0">
 <select class="mobile" aria-label="Architecture layer" onchange="location.hash='l'+this.selectedIndex">${layers.map(([n], i) => `<option ${level === i ? "selected" : ""}>L${i} · ${n}</option>`).join("")}</select>
 <div class="intro"><div class="spread"><h1><span class="tag">L${level}</span>${title}</h1><a class="btn row" target="_blank" rel="noopener" href="${source(level)}">${icon("code")} View code ${icon("up", 14)}</a></div><p>${desc}</p></div>
 <div class="card">
 <div class="bar spread"><h2>${icon("flow")} Request flow</h2><div class="tools"><button id="replay">${icon("replay", 16)} Replay</button><button aria-label="Expand diagram" id="expand">${icon("expand")}</button></div></div>
 <div id="drawing"></div><div class="note">${icon("info", 17)}<span id="note"></span></div></div>
 <div class="lower">
 <form id="query" class="box card">
 <div class="spread"><h2>${icon("terminal")} Query console</h2><a href="#guide" class="chip ${level > 2 ? "sim" : ""}">${level > 2 ? "Simulation" : "Browser sandbox"}</a></div>
 ${options()}
 <div class="controls"><div class="toggle"><button type="button" class="on" aria-pressed="true">Read</button><button type="button" aria-pressed="false">Write</button></div>
 <label>Key<input id="key" required maxlength="80" value="user:42" autocomplete="off"></label>
 <button class="primary" id="run" disabled>${icon("play", 14)} Run query</button></div>
 <label id="valueRow" hidden>Value<input id="value" maxlength="200" value="Ada Lovelace" autocomplete="off"></label>
 <div role="status" class="result" id="output"><em>›</em> Ready to run<br>Try reading <b>user:42</b>${cached.includes(level) ? " twice to see a cache hit." : " or write your own record."}</div>
 <div class="below spread"><span id="stats"></span><button type="button" id="reset">${icon("replay", 14)} Reset</button></div>
 </form>
 <section class="box card"><div class="spread"><h2>${icon("pulse", 20)} Read latency</h2><a class="textlink row" href="#benchmarks">Compare ${icon("arrow", 15)}</a></div>
 <p class="below">Median · 300 local reads per layer</p><div id="meters"></div>
 <p class="below">Recorded on Docker · warm cache · lower is better</p></section>
 </div></section>`;
  const change = () => {
    last = null;
    redraw();
  };
  $("#query").onsubmit = run;
  $("#reset").onclick = render;
  $("#key").oninput = change;
  if ($("#target"))
    $("#target").onchange = (e) => {
      region = e.target.selectedIndex;
      change();
    };
  if ($("#breaker"))
    $("#breaker").onchange = (e) => {
      broken = e.target.checked;
      change();
    };
  $(".toggle").onclick = (e) => {
    if (e.target.tagName !== "BUTTON") return;
    mode = e.target.textContent;
    document.querySelectorAll(".toggle button").forEach((b) => {
      b.classList.toggle("on", b === e.target);
      b.setAttribute("aria-pressed", b === e.target);
    });
    $("#valueRow").hidden = mode === "Read";
    $("#value").required = mode === "Write";
    change();
  };
  $("#replay").onclick = replay;
  $("#expand").onclick = () => {
    modal(title + " · " + mode, drawing(true) + "<p></p>", true);
    dialog.querySelector("p").textContent = $("#note").textContent;
    markPath(dialog);
  };
  redraw();
  sql.then((SQL) => {
    if (token !== generation) return;
    if (!SQL) {
      $("#output").textContent =
        "Unable to load SQLite. Reload this page to retry.";
      return;
    }
    reset(SQL);
    stats();
    $("#run").disabled = false;
  });
  benchmarks.then((data) => {
    if (token === generation)
      $("#meters").innerHTML = data
        ? bars(summary(data), "Median")
        : "Benchmark data unavailable.";
  });
}
function summary(data) {
  return data.samples.map((values) => {
    const sorted = values.slice().sort((a, b) => a - b);
    const total = values.reduce((a, b) => a + b, 0);
    return {
      Median: (sorted[149] + sorted[150]) / 2,
      P95: sorted[284],
      Throughput: 300000 / total,
    };
  });
}
function bars(rows, key) {
  const peak = Math.max(...rows.map((r) => r[key]));
  return rows
    .map(
      (r, i) =>
        `<div class="meter"><span>L${i} · ${layers[i][0]}</span><strong>${key === "Throughput" ? Math.round(r[key]) + " req/s" : r[key].toFixed(2) + " ms"}</strong><div class="track"><i style="width:${(100 * r[key]) / peak}%;background:${["#98b7f9", "#356bed", "#12ac9a"][i]}"></i></div></div>`,
    )
    .join("");
}
async function compare(token) {
  const data = await benchmarks;
  if (token !== generation) return;
  if (!data) {
    main.textContent = "Benchmark data unavailable. Reload to retry.";
    return;
  }
  const rows = summary(data);
  main.innerHTML = `<h1>Backend benchmarks</h1><p>One key, three read paths. Compare the actual FastAPI services running locally in Docker.</p>
 <section class="box card"><div class="spread"><h2>Warm reads</h2><select id="metric" style="width:auto;margin:0" aria-label="Metric"><option>Median</option><option>P95</option><option>Throughput</option></select></div>
 <div id="chart"></div><p id="explain"></p></section>
 <section class="box card"><h2>Measured results</h2><table><thead><tr><th>Layer</th><th>Median</th><th>P95</th><th>Throughput</th></tr></thead><tbody>
 ${rows.map((r, i) => `<tr><td><a class="textlink" href="#l${i}">L${i} · ${layers[i][0]}</a></td><td>${r.Median.toFixed(2)} ms</td><td>${r.P95.toFixed(2)} ms</td><td>${Math.round(r.Throughput)} req/s</td></tr>`).join("")}</tbody></table>
 <p>Connection reuse accounted for most of the improvement in this run. A Redis hit skipped the database entirely. The gap can change with payload size, network distance, and cache hit rate.</p></section>
 <section class="box card"><h2>How we measured</h2>
 <p>Recorded ${data.recorded.slice(0, 10)} UTC on ${data.machine} in Docker. One local HTTP client issued sequential reads of the same 128-byte value. Each layer had 20 warmups and 300 timed requests. All measured L2 reads were verified cache hits.</p>
 <p>Times include HTTP and response parsing. P95 is the nearest-rank 95th percentile. Throughput is the number of requests divided by total timed seconds, not a maximum capacity estimate. These are recorded snapshots, separate from your browser queries.</p>
 <p><a class="textlink" href="${repo}/blob/main/tools/measure.py">Benchmark script ↗</a> &nbsp; · &nbsp; <a class="textlink" href="measurements.json" download>Download samples ↓</a></p></section>`;
  const update = () => {
    const key = $("#metric").value;
    $("#chart").innerHTML = bars(rows, key);
    $("#explain").textContent =
      key === "Throughput"
        ? "Higher is better. Requests completed per second with a single client."
        : key === "P95"
          ? "95% of measured requests finished within this time. Lower is better."
          : "Half of the reads finished within this time. Lower is better.";
  };
  $("#metric").onchange = update;
  update();
}
function guide() {
  main.innerHTML = `<h1>How LayerLab works</h1>
 <section class="box card"><h2>Try a cache hit</h2>
 <p>Open <a class="textlink" href="#l2">L2 · Read Cache</a> and run the default query twice. The first read checks the database. The second stops at the cache. Write a different value to the same key and read it again to see invalidation.</p>
 <p>Change layers using the list or mobile selector. Select any machine to inspect its role. Replay highlights the current path. The diagram simplifies the backend and omits some intermediate services.</p></section>
 <section class="box card"><h2>What runs here?</h2>
 <p>The playground runs real SQL against a private, in-memory SQLite database in your browser. L0 reopens the database for each request, L1 reuses one connection as a model of pooling, and L2 adds a five-minute in-memory cache. No hosted PostgreSQL or Redis server handles your inputs.</p>
 <p>L3–L10 are simulations. SQLite namespaces represent separate stores, and timers model asynchronous updates. The routing and protection examples illustrate selected behaviors only. Browser times include local processing and depend on your device. No data is sent to the repository. Reset, change layers, or leave the playground to discard your session.</p>
 <p>For actual PostgreSQL and Redis performance see <a class="textlink" href="#benchmarks">backend benchmarks</a>. To run the full examples locally, see the <a class="textlink" href="${repo}">GitHub instructions ↗</a>.</p></section>
 <section class="box card"><h2>Explore all 11 layers</h2>${layers.map(([title, , desc, detail], i) => `<details><summary>L${i} · ${title}</summary><p>${desc} ${detail}</p><p><a class="textlink" href="#l${i}">Open playground →</a></p></details>`).join("")}</section>`;
}
function render() {
  const hash = location.hash.slice(1);
  if (/^l([0-9]|10)$/.test(hash)) level = Number(hash.slice(1));
  const page = ["benchmarks", "guide"].includes(hash) ? hash : "playground";
  const token = ++generation;
  if (page !== "playground") {
    db?.close();
    db = null;
    cache.clear();
    memory.clear();
    snapshot = null;
  }
  if (dialog.open) dialog.close();
  main.className = "wrap page";
  document
    .querySelectorAll("nav a")
    .forEach((a) => a.classList.toggle("active", a.hash === "#" + page));
  if (page === "playground") playground(token);
  else if (page === "benchmarks") compare(token);
  else guide();
}
window.matchMedia("(max-width:540px)").addEventListener("change", () => {
  if ($("#drawing")) redraw();
});
window.addEventListener("hashchange", () => {
  render();
  window.scrollTo(0, 0);
});
render();
