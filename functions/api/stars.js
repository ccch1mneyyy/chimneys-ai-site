// GET /api/stars → {"go": 47617, "tui": 8928}
//
// Star counts for the two repositories, asked from GitHub here rather than from the
// visitor's browser: api.github.com is slow or unreachable for many readers in China, and
// unauthenticated calls are limited per IP.
//
// Where the number comes from, in order:
//   1. api.github.com. Pages shares its outgoing addresses with other sites, so without a
//      token the 60-an-hour anonymous limit is usually already spent (429).
//   2. The repository's own page on github.com, which carries the exact count in its
//      embedded data ("stargazerCount":47617) and is not behind that limit.
//   3. ungh.cc, the unjs project's cached mirror: right to within a few hours.
//   4. The profile repository's data/stats.json, rewritten by its Action a few times a day.
//
// Each Cloudflare location keeps the answer for two minutes (one after a failure). A reader
// who arrives just after that is given the last count at once while a new one is fetched
// behind them; only a count older than a quarter of an hour makes the reader wait.
//
// Optional secret GITHUB_TOKEN (any token, no scopes) makes source 1 dependable.

const REPOS = { go: 'ccch1mneyyy/dsh-go', tui: 'ccch1mneyyy/dsh-TUI' };
const PROFILE_STATS = 'https://raw.githubusercontent.com/ccch1mneyyy/ccch1mneyyy/main/data/stats.json';
const FRESH_MS = 2 * 60_000;
const RETRY_MS = 60_000;
const WAIT_AFTER_MS = 15 * 60_000;
const KEEP_S = 30 * 86_400;
const UA = 'Mozilla/5.0 (compatible; chimneys.ai)';

const count = (n) => (Number.isInteger(n) && n >= 0 ? n : null);
const get = (url, headers) => fetch(url, { headers: { 'User-Agent': UA, ...headers }, signal: AbortSignal.timeout(6000) });

async function fromApi(repo, env) {
  const headers = { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
  if (env.GITHUB_TOKEN) headers.Authorization = `Bearer ${env.GITHUB_TOKEN}`;
  const res = await get(`https://api.github.com/repos/${repo}`, headers);
  return res.ok ? count((await res.json()).stargazers_count) : null;
}
async function fromPage(repo) {
  const res = await get(`https://github.com/${repo}`, { Accept: 'text/html' });
  if (!res.ok) return null;
  const m = (await res.text()).match(/\\?"stargazerCount\\?":\s*(\d+)/);
  return m ? count(Number(m[1])) : null;
}
async function fromMirror(repo) {
  const res = await get(`https://ungh.cc/repos/${repo}`);
  return res.ok ? count((await res.json()).repo?.stars) : null;
}
async function fromProfile(repo) {
  const res = await get(PROFILE_STATS);
  if (!res.ok) return null;
  const repos = (await res.json()).repos ?? {};
  const key = Object.keys(repos).find((k) => k.toLowerCase() === repo.toLowerCase());
  return count(repos[key]?.stars);
}
async function ask(repo, env) {
  for (const source of [fromApi, fromPage, fromMirror, fromProfile]) {
    try {
      const n = await source(repo, env);
      if (n !== null) return n;
    } catch {}
  }
  return null;
}

export async function onRequestGet({ request, env, waitUntil }) {
  const cache = caches.default;
  const key = new Request(new URL('/__edge/stars-2', request.url));
  const hit = await cache.match(key);
  let entry = hit ? await hit.json() : null;
  const now = Date.now();
  const refresh = async () => {
    const [go, tui] = await Promise.all([ask(REPOS.go, env), ask(REPOS.tui, env)]);
    const good = go !== null && tui !== null;
    const next = {
      go: go ?? entry?.go ?? null,
      tui: tui ?? entry?.tui ?? null,
      at: good ? now : (entry?.at ?? 0),
      next: now + (good ? FRESH_MS : RETRY_MS),
    };
    await cache
      .put(key, new Response(JSON.stringify(next), { headers: { 'Content-Type': 'application/json', 'Cache-Control': `max-age=${KEEP_S}` } }))
      .catch(() => {});
    return next;
  };
  if (!entry || now - (entry.at ?? 0) > WAIT_AFTER_MS) entry = await refresh();
  else if (now >= entry.next) waitUntil(refresh());
  if (entry.go === null && entry.tui === null) {
    return Response.json({ error: 'unavailable' }, { status: 503, headers: { 'Retry-After': '60' } });
  }
  return Response.json({ go: entry.go, tui: entry.tui }, { headers: { 'Cache-Control': 'public, max-age=30' } });
}
