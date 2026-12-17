# AnDao web app foundation

Thai-first customer web experience for the astrology platform described in `../MD/Horoscope.md`.

## Preview the landing page

Open `public/index.html` directly for a static preview. The stylesheet and hero image use relative paths, so they load from both the file preview and the local server. In the direct-file preview, the reading form and live readiness check are informational because browser security prevents API calls from `file://`.

## Run the app and API locally

Requires Node.js 24 or later and pnpm. Install dependencies before the first run.

```sh
pnpm install
pnpm start
```

Open `http://localhost:3000`.

## Vercel deployment

Set the Vercel project root to this `app` directory. The static landing page is served from `public/`, and the Node.js Function entry points are in `api/`. `package.json` pins the Vercel runtime to Node 24. `swisseph3` includes a Linux x64 prebuild, so Vercel's Linux runtime should avoid the macOS library-validation failure from ChatGPT's hardened Node runtime. Verify the Western and Thai chart endpoints on a preview deployment before enabling them for customers.

## Calculation engines

- `POST /api/engines/western/chart`: tropical planetary positions, retrograde flags, configurable house system, angles, house placements, mean/true lunar nodes, and a selectable versioned aspect profile. `aspectProfileId` accepts `WESTERN_MAJOR_ASPECTS_V1` (current provisional default) or `ASTRO_SEEK_NATAL_ORBS_V1` (optional compatibility profile with major/minor aspects and luminary orb allowances).
- `POST /api/engines/thai/chart`: sidereal Lahiri positions, selected mean/true node, derived Ketu, Lagna, and provisional whole-sign houses. Every result is marked `PROVISIONAL`.
- `POST /api/engines/tarot/draw`: three-card draw without replacement, upright/reversed orientation, versioned deck and spread, original reflection text, and random draw provenance.
- Unknown birth time is represented explicitly. The astrology engines return daily longitude ranges and suppress angles/houses rather than silently assuming noon.
- Birth inputs include the local civil time, IANA timezone, time accuracy, and coordinates. Repeated/nonexistent local times caused by daylight-saving transitions are rejected or require an explicit disambiguation.

Western and Thai endpoints use the official `swisseph3` binding. The pinned binding includes DE441 data for 1200–2400 CE. It is a pre-release; pinning and provenance make later changes auditable. The Swiss Ephemeris implementation has an AGPL/professional-license choice that must be resolved before distribution or activation of a public service. See [Swiss Ephemeris licensing](https://www.astro.com/swisseph/sweph_e.htm?lang=z&nho2=34) and the [official Node binding](https://github.com/aloistr/nse3).

## Current integration scope

- Responsive Thai landing page with text and voice product concepts.
- Node HTTP server, health/readiness endpoints, and calculation routes.
- Reading request endpoint remains gated until payment, persisted orders, and the complete report pipeline exist.
- LINE, Supabase, and ElevenLabs adapters are not yet connected.

## Provider setup

The server reports LINE or ElevenLabs as configured when `LINE_CHANNEL_ACCESS_TOKEN` or `ELEVENLABS_API_KEY` is present. Actual webhook verification, messaging, payment, voice narration, and user data storage are not implemented yet. Western/Thai calculation modules are implemented but require the Swiss binding described above. Never place provider secrets in browser code.

Install the pinned Swiss binding with `pnpm install --ignore-scripts` from this directory. `--ignore-scripts` skips the package's lifecycle test command; prebuilt native binaries are included for common platforms. The dependency is installed in this workspace. The tarot endpoint does not require it.

## Next implementation gates

1. Install the Swiss binding, build reference-chart comparisons, and resolve the license choice before public use.
2. Source/review Thai methodology evidence and decision register.
3. Review the aspect profile and uncertain-time range handling with astrology experts.
4. Persist readings, Tarot draws, and provenance in Supabase.
5. Add LINE webhook and asynchronous delivery after the correct project and account credentials are identified.
6. Add ElevenLabs narration after Thai voice QA and usage limits are defined.

## Free invited beta (31 Dec 2026)

- `POST /api/readings` makes one natal overview reading (Western natal, Thai provisional, 3-card Tarot upright only) and returns a private link `/reading.html#r=<token>`. No payment.
- `POST /api/reading-view` reopens a reading from its link.
- Nothing is stored: the birth details and Tarot seed are encrypted (AES-256-GCM) inside the link, which expires after 90 days.
- Required Vercel environment variables:
  - `ANDAO_INVITE_CODES`: comma-separated invite codes (case-insensitive). A link `https://andao.vercel.app/?invite=CODE#start` pre-fills the code.
  - `ANDAO_READING_SECRET`: at least 32 random characters. Changing it makes every existing reading link stop working.
  - `ANTHROPIC_API_KEY` (optional): turns on the full Claude-written reading (personality, year ahead, love, work and money, wellbeing, month by month, lucky details, Tarot). Model: `claude-opus-5-5`, override with `ANDAO_WRITER_MODEL`.
  - Vercel Blob store connected to the project (optional, needed with the key): keeps each written reading, encrypted, so a link shows the same text and is paid for once. Without both, the page shows the template overview as before.
- `/api/status` reports `beta.state` (`ready` or `setup_required` with the missing variable names).
- Consent wording and the Thai privacy notice (draft) are in `public/index.html` and `public/privacy.html`.
