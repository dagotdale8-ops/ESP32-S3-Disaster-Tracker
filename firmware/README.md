# ESP32-S3 Wi-Fi relay

The optional relay fetches a compact snapshot from the [dashboard gateway](../README.md) once a minute. It makes the same data available over HTTP and WebSocket to browsers on your local network. The computer running the gateway must stay on. The board has no hazard sensors and cannot issue official warnings.

## What you need

- [ESP32-S3-DevKitC-1-N8](https://docs.platformio.org/en/latest/boards/espressif32/esp32-s3-devkitc-1.html) with 8 MB flash. The build uses Arduino and requires no PSRAM, external sensors or extra wiring. Check your board variant before flashing.
- A USB data cable connected to the board's USB-to-UART port, plus access to a trusted 2.4 GHz Wi-Fi network.
- [PlatformIO Core](https://docs.platformio.org/en/latest/core/installation/index.html) or the PlatformIO IDE terminal, plus the Node.js installation described in the root README. Run the commands below from the **repository root**.

## Start the gateway

```sh
npm ci
npm run build
npm start -- --lan
```

Choose the printed LAN feed URL for the computer's local network adapter. For example, if the computer is at `192.168.1.10`, open `http://192.168.1.10:4173/api/all` from another device on the same Wi-Fi. Expect a JSON object with `version: 1`, `feeds` and `events`. Leave this terminal running.

**Network scope.** LAN mode listens on all IPv4 interfaces. The gateway contacts the public providers over HTTPS. Traffic between local devices uses unauthenticated HTTP and WebSocket. Any reachable client can read the data. Use a trusted private network, restrict gateway access to that subnet and keep all three ports off the public internet. The relay enables cross-origin reading of the public snapshot.

## Configure and flash

1. Copy [include/config.example.h](include/config.example.h) to `firmware/include/tracker_config.h`. Edit the copy only. The template compiles with networking disabled.
2. Enter your Wi-Fi name and password as C++ strings in `TRACKER_SSID` and `TRACKER_PASSWORD`. Set `TRACKER_URL` to the computer's LAN feed URL, including the port and `/api/all`. A loopback address would point back at the board.
3. Keep the local header and any compiled binaries private. The Wi-Fi settings are embedded in the firmware. Both the header and PlatformIO build directory are ignored by Git.
4. Open a second terminal. Check the serial port and build first. PlatformIO downloads the pinned dependencies on the first run.

```sh
pio device list
pio run -d firmware
```

Uploading replaces the selected board's current firmware. Confirm the port belongs to the intended board. Replace `COM5` with your port in both commands, for example `/dev/ttyUSB0` on Linux.

```sh
pio run -d firmware -t upload --upload-port COM5
pio device monitor -p COM5 -b 115200
```

Press **RESET** if the startup text has already passed. Look for `Relay IP` and `Snapshot` in the serial output. Open the computer's HTTP dashboard and choose **ESP32-S3**. Enter the board's private IPv4 address alone, without a scheme or port. The board's own root page is a small diagnostic page.

## Hardware smoke test

Use the board's address in place of `BOARD_IP`. Allow one polling cycle after a change.

| Check | Expected result |
| --- | --- |
| Open `http://BOARD_IP/health` | HTTP 200 and `{"relay":"ready"}` after a successful gateway fetch. This checks relay transport. Check each feed's timestamp and stale flag separately. |
| Open `http://BOARD_IP/api/all` | A version 1 snapshot with at most 40 reports and a 12,000-byte limit. A healthy feed can have no matching events. |
| Inspect the browser's Network panel after connecting | `ws://BOARD_IP:81/ws` receives a snapshot on connection when ready and after successful polls. The dashboard also supports HTTP polling. |
| Stop the gateway, keeping Wi-Fi connected | The next failed poll makes the board endpoints return HTTP 503 and sends an error over the socket. No simulated events should appear. |
| Restart the gateway | The next successful poll restores data. If Wi-Fi has reconnected, check whether DHCP assigned a different IP. |

## Troubleshooting

- **No serial output or upload failure.** Use a data cable, check that you selected the USB-to-UART connector and close any other serial monitor. If automatic download mode fails, hold **BOOT**, press and release **RESET**, then release **BOOT** and retry the upload. See [Espressif's board guide](https://docs.espressif.com/projects/esp-dev-kits/en/latest/esp32s3/esp-dev-kits-en-master-esp32s3.pdf).
- **No relay IP.** Recheck the network name and password. Use a 2.4 GHz network that allows devices to communicate with each other. Rebuild and flash after changing the header.
- **Gateway unavailable.** Check the URL from a second LAN device. Verify the computer is awake, LAN mode is enabled, and its firewall permits inbound TCP 4173 from the trusted subnet. A slow upstream request can delay the board's response during a poll.
- **Browser cannot connect.** Use the gateway's HTTP page on the same network, grant the browser local-network access if prompted, and verify that TCP ports 80 and 81 on the board are reachable. HTTPS pages can block these unencrypted local connections.
