# Current climber count Worker

The homepage climber counter (`<aside class="occupancy" data-endpoint="">` in `index.html`) shows
**sample data** while `data-endpoint` is empty. RockGymPro serves the real count only inside an iframe
page without CORS headers, so a browser on our domain can't read it. This Cloudflare Worker reads it for us.

## Turn on the live count
1. `cd workers/occupancy && npx wrangler deploy`
2. Copy the Worker URL (for example `https://overhang-occupancy.<account>.workers.dev`).
3. In `index.html`, set `data-endpoint="<that URL>"` on the `occupancy` aside.
   The "Sample data" badge switches to a pulsing "Live" badge automatically.

## Response
`GET /` returns `{ "count", "capacity", "label", "updatedText", "updatedAt" }`, cached for 60 seconds.
If RockGymPro can't be reached it returns HTTP 502 and the card says the live count is unavailable.

Optional vars: `ALLOWED_ORIGINS` (comma-separated) and `RGP_URL` (a different RockGymPro occupancy page).
