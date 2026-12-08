// Contract checks against a running app: node scripts/smoke.mjs [baseUrl]
// Time-travel checks need the server started with TEST_MODE=1.
const base = (process.argv[2] || "http://localhost:3000").replace(/\/$/, "");
let failed = 0;

function check(name, cond, extra = "") {
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}${cond ? "" : "  " + extra}`);
  if (!cond) failed++;
}

async function req(path, opts = {}) {
  const res = await fetch(base + path, opts);
  const text = await res.text();
  let json;
  try { json = JSON.parse(text); } catch {}
  return { status: res.status, json, text, type: res.headers.get("content-type") || "" };
}

const post = (body, headers = {}) =>
  req("/api/pastes", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

let r = await req("/api/healthz");
check("healthz 200 ok:true", r.status === 200 && r.json?.ok === true, JSON.stringify(r));

r = await post({ content: "hello world" });
check("create 201 with id+url", r.status === 201 && r.json?.id && r.json?.url?.endsWith(`/p/${r.json.id}`), r.text);
const id = r.json?.id;

r = await req(`/api/pastes/${id}`);
check("fetch unlimited", r.status === 200 && r.json?.content === "hello world" && r.json.remaining_views === null && r.json.expires_at === null, r.text);

r = await req(`/p/${id}`);
check("html view 200", r.status === 200 && r.type.includes("text/html") && r.text.includes("hello world"), r.status);

r = await post({ content: "<script>alert(1)</script>" });
r = await req(`/p/${r.json.id}`);
check("html escapes content", !r.text.includes("<script>alert(1)</script>") && r.text.includes("&lt;script&gt;"));

for (const [name, body] of [
  ["missing content", {}],
  ["empty content", { content: "  " }],
  ["non-string content", { content: 5 }],
  ["ttl 0", { content: "x", ttl_seconds: 0 }],
  ["ttl float", { content: "x", ttl_seconds: 1.5 }],
  ["ttl string", { content: "x", ttl_seconds: "10" }],
  ["max_views 0", { content: "x", max_views: 0 }],
  ["max_views negative", { content: "x", max_views: -1 }],
  ["bad json", "{not json"],
]) {
  r = await post(body);
  check(`invalid: ${name} -> 400 json`, r.status === 400 && typeof r.json?.error === "string", `${r.status} ${r.text}`);
}

r = await req("/api/pastes/doesnotexist");
check("unknown id -> 404 json", r.status === 404 && r.json?.error, r.text);
r = await req("/p/doesnotexist");
check("unknown id html -> 404", r.status === 404, r.status);

r = await post({ content: "two views", max_views: 2 });
const vid = r.json.id;
r = await req(`/api/pastes/${vid}`);
check("max_views: 1st -> remaining 1", r.status === 200 && r.json.remaining_views === 1, r.text);
r = await req(`/api/pastes/${vid}`);
check("max_views: 2nd -> remaining 0", r.status === 200 && r.json.remaining_views === 0, r.text);
r = await req(`/api/pastes/${vid}`);
check("max_views: 3rd -> 404", r.status === 404, r.text);
r = await req(`/p/${vid}`);
check("max_views: html after limit -> 404", r.status === 404, r.status);

r = await post({ content: "concurrent", max_views: 3 });
const cid = r.json.id;
const results = await Promise.all(Array.from({ length: 10 }, () => req(`/api/pastes/${cid}`)));
check("concurrent fetches never exceed max_views", results.filter((x) => x.status === 200).length === 3,
  results.map((x) => x.status).join(","));

const t0 = Date.now();
r = await post({ content: "ttl", ttl_seconds: 60 }, { "x-test-now-ms": String(t0) });
const tid = r.json.id;
r = await req(`/api/pastes/${tid}`, { headers: { "x-test-now-ms": String(t0 + 59_000) } });
check("ttl: before expiry -> 200 with expires_at", r.status === 200 && r.json.expires_at === new Date(t0 + 60_000).toISOString(), r.text);
r = await req(`/api/pastes/${tid}`, { headers: { "x-test-now-ms": String(t0 + 60_000) } });
check("ttl: at expiry (x-test-now-ms, needs TEST_MODE=1) -> 404", r.status === 404, r.text);
r = await req(`/p/${tid}`, { headers: { "x-test-now-ms": String(t0 + 61_000) } });
check("ttl: html after expiry -> 404", r.status === 404, r.status);

r = await post({ content: "both", ttl_seconds: 60, max_views: 1 }, { "x-test-now-ms": String(t0) });
const bid = r.json.id;
r = await req(`/api/pastes/${bid}`, { headers: { "x-test-now-ms": String(t0 + 1000) } });
check("combined: 1st view ok", r.status === 200 && r.json.remaining_views === 0, r.text);
r = await req(`/api/pastes/${bid}`, { headers: { "x-test-now-ms": String(t0 + 2000) } });
check("combined: views exhausted first -> 404", r.status === 404, r.text);

console.log(failed ? `\n${failed} check(s) failed` : "\nAll checks passed");
process.exit(failed ? 1 : 0);
