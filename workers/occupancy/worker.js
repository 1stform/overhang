/**
 * OVERhang current climber count — Cloudflare Worker.
 *
 * RockGymPro only publishes the count inside an iframe page with no CORS headers,
 * so the website cannot read it directly. This Worker fetches that page, pulls out
 * the numbers and returns small JSON the homepage can read:
 *
 *   { "count": 10, "capacity": 30, "label": "Current Climber Count",
 *     "updatedText": "Updated 7 min ago", "updatedAt": "2026-12-17T23:50:00.000Z" }
 *
 * Deploy with `npx wrangler deploy`, then put the Worker URL in the homepage's
 * data-endpoint attribute on <aside class="occupancy">.
 */
const DEFAULT_SOURCE = 'https://portal.rockgympro.com/portal/public/e4f8e07377b8d1ba053944154f4c2c50/occupancy?&iframeid=occupancyCounter&fId=';
const DEFAULT_ORIGINS = 'https://overhang.ca,https://www.overhang.ca,https://proto.amrad.ca';

export function parseOccupancy(html, now = Date.now()) {
  const num = (key) => {
    const m = html.match(new RegExp(`['"]${key}['"]\\s*:\\s*(\\d+)`));
    return m ? Number(m[1]) : NaN;
  };
  const str = (key) => {
    const m = html.match(new RegExp(`['"]${key}['"]\\s*:\\s*'([^']*)'`));
    return m ? m[1].replace(/&nbsp;?/g, ' ').replace(/\s+/g, ' ').trim() : '';
  };
  const count = num('count');
  const capacity = num('capacity');
  if (!Number.isFinite(count) || !Number.isFinite(capacity)) throw new Error('Count not found in RockGymPro page');

  const last = str('lastUpdate');                     // e.g. "Last updated: 7 mins ago"
  const age = last.match(/(\d+)\s*(sec|min|hour|hr|day)/i);
  const unit = age && { sec: 1, min: 60, hour: 3600, hr: 3600, day: 86400 }[age[2].toLowerCase()];
  const updatedAt = age ? new Date(now - Number(age[1]) * unit * 1000).toISOString() : null;
  const updatedText = last ? last.replace(/^last updated:?\s*/i, 'Updated ').replace(/\bmins\b/, 'min') : '';

  return { count, capacity, label: str('subLabel') || 'Current Climber Count', updatedText, updatedAt };
}

export default {
  async fetch(request, env) {
    const origins = (env.ALLOWED_ORIGINS || DEFAULT_ORIGINS).split(',').map((o) => o.trim());
    const origin = request.headers.get('Origin');
    const cors = {
      'Access-Control-Allow-Origin': origin && origins.includes(origin) ? origin : origins[0],
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      Vary: 'Origin',
    };
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (request.method !== 'GET') return new Response('Method not allowed', { status: 405, headers: cors });

    try {
      // Cache the upstream page for a minute so busy pages don't hammer RockGymPro.
      const upstream = await fetch(env.RGP_URL || DEFAULT_SOURCE, {
        headers: { 'User-Agent': 'OVERhang occupancy worker' },
        cf: { cacheTtl: 60, cacheEverything: true },
      });
      if (!upstream.ok) throw new Error(`RockGymPro responded ${upstream.status}`);
      const body = JSON.stringify(parseOccupancy(await upstream.text()));
      return new Response(body, { headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=60' } });
    } catch (err) {
      return new Response(JSON.stringify({ error: String(err.message || err) }), {
        status: 502, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      });
    }
  },
};
