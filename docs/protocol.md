# Snapshot protocol v1

The gateway and board serve `GET /api/all` with a UTF-8 JSON body, a byte-accurate `Content-Length` and `Cache-Control: no-store`. The board also sends the full snapshot as a text frame on `ws://BOARD_IP:81/ws` on connection and after each successful check. Clients replace the previous snapshot. The board's `GET /health` reports relay availability independently of the two providers.

## Example

This is a fictional test fixture. Timestamps are fixed Unix milliseconds in UTC, so the live client will reject it once it expires.

```json
{
  "version": 1,
  "generatedAt": 1775304000000,
  "feeds": {
    "USGS": { "checkedAt": 1775304000000, "stale": false },
    "GDACS": { "checkedAt": null, "stale": true }
  },
  "events": [
    {
      "kind": "quake",
      "id": "example",
      "title": "Fictional test point",
      "time": 1775303940000,
      "lat": 12.5,
      "lon": 123.1,
      "magnitude": 4.2,
      "depth": 18
    }
  ],
  "truncated": false
}
```

- `generatedAt` marks snapshot creation. `checkedAt` marks the last successful provider check. The browser rejects snapshots older than 15 minutes or more than one minute ahead of its clock.
- `stale: true` means the latest check failed or the data expired. The gateway can keep cached events for up to one hour after a successful check. A null timestamp means the provider is unavailable. An empty list with fresh timestamps means there were no matches.
- Use the pair `kind` and `id` as the key. For a USGS `quake`, `time` is the occurrence time, `magnitude` is numeric and `depth` is in kilometers. For a GDACS `cyclone`, `volcano` or `flood`, use the numeric event ID as a string, the modification or publication time, and a `level` of `Green`, `Orange` or `Red`. Coordinates represent report points in decimal degrees.
- The gateway sorts newest first. The limit is 40 reports or 12,000 bytes, whichever comes first. When `truncated` is true, all counts and charts reflect the subset shown.
- On a failed gateway fetch, the board responds with HTTP 503 and sends a WebSocket error object. Use the next successful snapshot to restore the display. Never substitute simulated events during an outage.

The [TypeScript contract](../src/types.ts) and [automated checks](../tests/gateway.test.ts) are the reference for validation.
