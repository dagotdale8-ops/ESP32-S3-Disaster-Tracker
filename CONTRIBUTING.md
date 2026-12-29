# Contributing to ESP32-S3 Disaster Tracker

Start a focused branch from the latest main branch. For a bug, include the mode, steps to reproduce it, and what you expected to see. Remove network details and credentials from logs and screenshots.

## Dashboard and data feeds

Use Node.js 24 and run `npm ci` from the repository root. Start the development server with `npm run dev`. In Demo mode, try the hazard filters and report details without a board.

Before opening a pull request, run the same checks as [CI](.github/workflows/ci.yml).

```sh
npm run format:check
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Use `npm run format` to apply the project's formatting. The browser installation is needed once per Playwright version. On Linux, use `npx playwright install --with-deps chromium` if system libraries are missing.

For feed changes, add a small local fixture and test valid, missing and stale records. Keep simulated events confined to Demo mode. Preserve the distinction between a successful check with zero matches and an unavailable source. Use `npm run check:feeds` separately for a manual check against the providers.

## ESP32-S3 relay

Follow the [firmware guide](firmware/README.md) and run `pio run -d firmware`. Keep `firmware/include/tracker_config.h` and compiled binaries out of Git. CI compiles the relay with a dummy network name. For a hardware test, report the board model and the results of connecting, losing Wi-Fi and reconnecting.

## Request review

Describe the behavior change, list the checks you ran and mention any untested hardware or network conditions. Include desktop and mobile screenshots for visible changes. Use fictional demo reports for screenshots. Credit third-party sources and include only code you can contribute under the [Apache 2.0 license](LICENSE).
