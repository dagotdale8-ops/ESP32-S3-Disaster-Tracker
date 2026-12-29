# ESP32-S3 Disaster Tracker

Explore a week of earthquake, volcano, tropical cyclone and flood reports around the Philippines. Filter the map by hazard, inspect an event and follow its link to the original report. Run the dashboard on a computer or add an ESP32-S3 as a Wi-Fi relay.

> [!WARNING]
> This prototype is for learning and reference. Reports can be delayed, incomplete or wrong. An empty map does **not** mean conditions are safe. For emergency decisions, follow [PHIVOLCS](https://www.phivolcs.dost.gov.ph/), [PAGASA](https://www.pagasa.dost.gov.ph/) and local authorities.

![Desktop dashboard in Demo mode with fictional reports on the Philippines map](docs/images/overview.png)

<details>
<summary>Mobile preview · fictional demo data</summary>

<img src="docs/images/mobile.png" alt="Mobile dashboard in Demo mode with hazard filters and a regional map" width="360">

</details>

## Quick start

Install [Node.js](https://nodejs.org/) 24 or later with npm. Download and extract the project from **Code → Download ZIP**, or clone it with Git. In the folder containing `package.json`, run these commands.

```sh
npm ci
npm run build
npm start
```

Open [http://127.0.0.1:4173](http://127.0.0.1:4173). Leave the terminal running. Press **Ctrl+C** to stop the server. The default setup requires neither an API key nor a board.

| Mode | What to try |
| --- | --- |
| **Public feeds** | Check the last successful fetch for each source, then select a report to see its coordinates and source link. Internet access is required. |
| **Demo** | Try the filters and map with fictional examples generated in the browser. Feed failures never switch to these examples. |
| **ESP32-S3** | Follow the [firmware setup and flashing guide](firmware/README.md), then enter the board's private IPv4 address in the dashboard. |

## How the data travels

The local Node.js server fetches both global feeds over HTTPS, checks the response format and timestamps, and filters the results. The React dashboard requests a JSON snapshot from [`GET /api/all`](http://127.0.0.1:4173/api/all) every minute. The server caches successful checks for five minutes, so refreshing the browser can return the same reports.

With the optional relay, keep the server running with `npm start -- --lan`. The ESP32-S3 retrieves the same snapshot over Wi-Fi and shares it over WebSocket with HTTP fallback. The board relies on the server for data. Use this mode only on a trusted private network. The local endpoints use unencrypted connections without authentication.

**Upgrading an existing device?** This version uses a [versioned snapshot](docs/protocol.md) with source timestamps. Update the dashboard and relay together. Older payloads without source information will be rejected.

## Reading the map

The dashed outline marks the area used to filter reports. Select a marker or a row to inspect its coordinates. Nearby points separate as the map zooms in. If two reports share the same position, select them individually in the list. **Reset view** restores the regional extent.

| Source | Included reports | Time displayed in Philippine time (UTC+8) |
| --- | --- | --- |
| [U.S. Geological Survey](https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php) · [GeoJSON feed](https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_week.geojson) | Earthquakes of magnitude 2.5 and above | Earthquake occurrence |
| [Global Disaster Alert and Coordination System (GDACS)](https://www.gdacs.org/) · [RSS feed](https://www.gdacs.org/xml/rss.xml) | Tropical cyclones, volcanic events and floods | Latest report update or publication |

- **Coverage.** A report's point must fall within 4–22° N and 116–130° E. This rectangle includes neighboring waters and can miss hazards originating outside it. A point does not show the full affected area.
- **Counts.** The snapshot holds up to 40 of the newest reports from the past seven days, capped at 12,000 bytes for the board. The chart counts displayed reports in rolling 24-hour intervals. Some ongoing events may be absent.
- **Outages.** Check **Data sources** for the last successful fetch. A failed check can leave cached reports visible for up to one hour after the last success. The browser rejects snapshots older than 15 minutes. Keep the computer clock accurate.
- **Alert levels.** GDACS colors describe its own impact assessments. Consult the [GDACS terms of use](https://www.gdacs.org/About/termofuse.aspx) and check the relevant Philippine agency's bulletins.

## Development and checks

Run `npm run dev` for local development with Vite and the same feed endpoint. Run the following from the repository root after `npm ci`.

| Command | Purpose |
| --- | --- |
| `npm run format:check` | Check code formatting with Prettier. |
| `npm run lint` | Check source code with ESLint. |
| `npm test` | Run the automated tests with local fixtures. |
| `npm run build` | Type-check the project and build the dashboard. |
| `npx playwright install chromium` | Install the browser for end-to-end tests once. |
| `npm run test:e2e` | Exercise the dashboard in Chromium. |
| `npm run check:feeds` | Contact both providers and check the snapshot. A valid feed can return zero regional records. |

See [Contributing](CONTRIBUTING.md) for the review workflow.

## Credits and license

Project code is licensed under [Apache 2.0](LICENSE). External data and dependencies retain their own terms. See [third-party notices](THIRD_PARTY_NOTICES.md). The dashboard filters and formats USGS and GDACS reports. The regional basemap uses [Natural Earth](https://www.naturalearthdata.com/) data via [world-atlas](https://github.com/topojson/world-atlas). Run `npm run map:build` to regenerate the local coastline.
