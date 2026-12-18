# Current climber count Worker

The climber counter (`<aside class="occupancy" data-endpoint="">` on the homepage and the gym page) shows
**sample data** while `data-endpoint` is empty. RockGymPro serves the real count only inside an iframe
page without CORS headers, so a browser on our domain can't read it. This Cloudflare Worker reads it for us.

## Turn on the live count
1. `cd workers/occupancy && npx wrangler deploy`
2. Copy the Worker URL (for example `https://overhang-occupancy.<account>.workers.dev`).
3. Set `data-endpoint="<that URL>"` on the `occupancy` aside in **both** `index.html` and `gym/index.html`.
   The "Sample data" note then switches to "Updated N min ago".

## Response
`GET /` returns `{ "count", "capacity", "label", "updatedText", "updatedAt" }`, cached for 60 seconds.
If RockGymPro can't be reached it returns HTTP 502 and the counter says the live count is unavailable.

Optional vars: `ALLOWED_ORIGINS` (comma-separated) and `RGP_URL` (a different RockGymPro occupancy page).
