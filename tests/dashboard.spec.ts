import { test, expect, type Page } from '@playwright/test';
import type { Snapshot } from '../src/types.ts';

function example(title = 'Sample regional report'): Snapshot {
  const now = Date.now();
  const feed = { checkedAt: now, stale: false };
  return {
    version: 1,
    generatedAt: now,
    feeds: { USGS: feed, GDACS: feed },
    truncated: false,
    events: [
      {
        id: 'us-test',
        kind: 'quake',
        magnitude: 4.5,
        depth: 25,
        title,
        lat: 13,
        lon: 122,
        time: now - 1000,
      },
    ],
  };
}

async function open(page: Page) {
  await page.route('**/api/all', (route) => route.fulfill({ json: example() }));
  await page.goto('/');
  await expect(page.getByText('Sample regional report')).toBeVisible();
}

test('public report, source link and empty category', async ({ page }) => {
  await open(page);
  await page.getByText('Sample regional report').click();
  await expect(page.getByRole('link', { name: 'View USGS report' })).toHaveAttribute(
    'href',
    'https://earthquake.usgs.gov/earthquakes/eventpage/us-test',
  );
  await page.getByRole('button', { name: /^Floods/ }).click();
  await expect(page.locator('.reports')).toContainText('No matching reports');
  await expect(page.locator('.pin')).toHaveCount(0);
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('failed and stale snapshots never substitute simulation', async ({ page }) => {
  const snapshot = example();
  snapshot.feeds.GDACS = { checkedAt: null, stale: true };
  await page.route('**/api/all', (route) => route.fulfill({ json: snapshot }));
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText('GDACS unavailable');
  await expect(page.locator('.filter.flood')).toContainText('–');
  snapshot.generatedAt -= 3600000;
  await page.getByRole('button', { name: 'Refresh snapshot' }).click();
  await expect(page.getByRole('alert')).toContainText('snapshot expired');
  await expect(page.locator('.report')).toHaveCount(0);
  await page.getByRole('button', { name: 'Demo' }).click();
  await expect(page.locator('.report')).toHaveCount(12);
  await page.route('**/api/all', (route) => route.fulfill({ status: 503 }));
  await page.getByRole('button', { name: 'Public feeds' }).click();
  await expect(page.getByRole('alert')).toContainText('unavailable');
  await expect(page.locator('.report')).toHaveCount(0);
});

test('device validates the address, accepts WebSocket snapshots and recovers via HTTP', async ({
  page,
}) => {
  await page.clock.install();
  await open(page);
  const host = '192.168.1.58';
  await page.route('http://' + host + '/api/all', (route) =>
    route.fulfill({
      json: example('REST fallback'),
      headers: { 'Access-Control-Allow-Origin': '*' },
    }),
  );
  let connections = 0;
  await page.routeWebSocket('ws://' + host + ':81/ws', (socket) => {
    connections++;
    if (connections === 1) socket.send(JSON.stringify(example('Device push')));
    socket.close();
  });
  await page.getByRole('button', { name: 'ESP32-S3' }).click();
  await page.getByLabel('Board IPv4 address').fill('8.8.8.8');
  await expect(page.getByRole('button', { name: 'Connect', exact: true })).toBeDisabled();
  await page.getByLabel('Board IPv4 address').fill(host);
  await page.getByRole('button', { name: 'Connect', exact: true }).click();
  await expect(page.getByText('Device push')).toBeVisible();
  await page.clock.runFor(61000);
  await expect(page.getByText('REST fallback')).toBeVisible();
  expect(connections).toBeGreaterThan(1);
});

test('selecting a report separates nearby map markers until reset', async ({ page }) => {
  const data = example('Offshore A');
  data.events.push({ ...data.events[0], id: 'us-next', title: 'Offshore B', lat: 13.22 });
  await page.route('**/api/all', (route) => route.fulfill({ json: data }));
  await page.goto('/');
  const pins = page.locator('.pin');
  await expect(pins).toHaveCount(2);
  const spacing = () =>
    pins.evaluateAll(([a, b]) =>
      Math.abs(a.getBoundingClientRect().y - b.getBoundingClientRect().y),
    );
  expect(await spacing()).toBeLessThan(28);
  await page.getByText('Offshore A').click();
  await expect.poll(spacing).toBeGreaterThan(28);
  await page.getByRole('button', { name: 'Reset view' }).click();
  await expect.poll(spacing).toBeLessThan(28);
});

test('keyboard selection survives the automatic refresh', async ({ page }) => {
  await page.clock.install();
  await open(page);
  const pin = page.getByRole('button', { name: /Show Earthquake/ });
  await pin.focus();
  await pin.press('Enter');
  await expect(pin).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.mapNote')).toContainText('Sample regional report');
  const update = page.waitForResponse('**/api/all');
  await page.clock.runFor(61000);
  await update;
  await expect(pin).toBeFocused();
  await expect(page.getByText('Depth: 25.0 km')).toBeVisible();
});

for (const [image, width, height] of [
  ['overview', 1440, 1050],
  ['mobile', 390, 844],
] as const) {
  test('demo map, filters, theme and layout · ' + image, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await open(page);
    await page.getByRole('button', { name: 'Demo' }).click();
    await expect(page.getByText(/every event shown/i)).toBeVisible();
    await expect(page.locator('.pin')).toHaveCount(12);
    await expect(page.locator('.map canvas')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
    if (process.env.CAPTURE_DOCS) {
      await page.waitForFunction(() => !!document.querySelector('.leaflet-overlay-pane canvas'));
      await page.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
      );
      await page.screenshot({
        path: 'docs/images/' + image + '.png',
        fullPage: true,
        animations: 'disabled',
      });
    }
    await page.getByRole('button', { name: /^Volcanoes/ }).click();
    await expect(page.locator('.pin')).toHaveCount(2);
    await page.getByRole('button', { name: /Show Volcano · Mayon/ }).click();
    await expect(page.getByText('Simulated example')).toBeVisible();
    await page.getByRole('button', { name: 'Dark mode' }).click();
    await expect(page.locator('html')).toHaveClass('dark');
    expect(errors).toEqual([]);
  });
}
