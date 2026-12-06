// GET /api/stars → {"go": 38836, "tui": 8724}
//
// Star counts for the two repositories, asked from GitHub here rather than from the
// visitor's browser: api.github.com is slow or unreachable for many readers in China, and
// unauthenticated calls are limited per IP. Each Cloudflare location keeps the answer for
// ten minutes (one minute after a failure) and goes on serving the last good count when
// GitHub does not answer. Order of asking: GitHub, ungh.cc, then the profile repository's
// data/stats.json.
//
// Optional secret GITHUB_TOKEN (any token, no scopes): Pages shares its outgoing IPs with
// other sites, so the 60-an-hour anonymous limit is often already spent.

const REPOS = { go: 'ccch1mneyyy/dsh-go', tui: 'ccch1mneyyy/dsh-TUI' };
const PROFILE_STATS = 'https://raw.githubusercontent.com/ccch1mneyyy/ccch1mneyyy/main/data/stats.json';
const FRESH_MS = 10 * 60_000;
const RETRY_MS = 60_000;
const KEEP_S = 30 * 86_400;

async function ask(repo, env) {
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'chimneys.ai',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (env.GITHUB_TOKEN) headers.Authorization = `Bearer ${env.GITHUB_TOKEN}`;
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}`, { headers, signal: AbortSignal.timeout(5000) });
    if (res.ok) {
      const n = (await res.json()).stargazers_count;
      if (Number.isInteger(n) && n >= 0) return n;
    } else console.error('stars', repo, res.status);
  } catch (e) {
    console.error('stars', repo, String(e));
  }
  // ungh.cc is the unjs project's cached mirror of the same public numbers
  try {
    const res = await fetch(`https://ungh.cc/repos/${repo}`, { signal: AbortSignal.timeout(5000) });
    if (res.ok) {
      const n = (await res.json()).repo?.stars;
      if (Number.isInteger(n) && n >= 0) return n;
    }
  } catch {}
  // last, the numbers the GitHub profile page is drawn from: its Action rewrites this file
  // every six hours, so it is at most that stale
  try {
    const res = await fetch(PROFILE_STATS, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return null;
    const repos = (await res.json()).repos ?? {};
    const key = Object.keys(repos).find((k) => k.toLowerCase() === repo.toLowerCase());
    const n = repos[key]?.stars;
    return Number.isInteger(n) && n >= 0 ? n : null;
  } catch {
    return null;
  }
}

export async function onRequestGet({ request, env, waitUntil }) {
  const cache = caches.default;
  const key = new Request(new URL('/__edge/stars', request.url));
  const hit = await cache.match(key);
  let entry = hit ? await hit.json() : null;
  const now = Date.now();
  if (!entry || now >= entry.next) {
    const [go, tui] = await Promise.all([ask(REPOS.go, env), ask(REPOS.tui, env)]);
    entry = {
      go: go ?? entry?.go ?? null,
      tui: tui ?? entry?.tui ?? null,
      next: now + (go !== null && tui !== null ? FRESH_MS : RETRY_MS),
    };
    const body = new Response(JSON.stringify(entry), {
      headers: { 'Content-Type': 'application/json', 'Cache-Control': `max-age=${KEEP_S}` },
    });
    waitUntil(cache.put(key, body).catch(() => {}));
  }
  if (entry.go === null && entry.tui === null) {
    return Response.json({ error: 'unavailable' }, { status: 503, headers: { 'Retry-After': '60' } });
  }
  return Response.json({ go: entry.go, tui: entry.tui }, { headers: { 'Cache-Control': 'public, max-age=300' } });
}
