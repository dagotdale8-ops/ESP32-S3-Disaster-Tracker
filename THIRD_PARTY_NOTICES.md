# Third-party notices

The [Apache 2.0 license](LICENSE) covers this project's original code. Dependencies, fonts, map data and reports retain their own terms.

## Browser and map

The [browser license file](public/notices/licenses.txt) contains copyright and permission notices for React, React DOM, Scheduler, Leaflet, Lucide React, Manrope, world-atlas, topojson-client, Vite and Rolldown. Keep `notices/licenses.txt` with the built dashboard. Vite copies it into `dist/` on each build.

The variable [Manrope](https://github.com/googlefonts/manrope) font is distributed under the SIL Open Font License 1.1. The map generator simplifies and bounds [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) 1:10m polygons from [world-atlas](https://github.com/topojson/world-atlas). Its coastline is for orientation only.

## Public reports

- Earthquakes come from the [U.S. Geological Survey GeoJSON feeds](https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php).
- Cyclones, floods and volcanic events come from the [Global Disaster Alert and Coordination System (GDACS)](https://www.gdacs.org/xml/rss.xml). Credit the European Union under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) where indicated by the feed. See the [GDACS disclaimer and terms](https://www.gdacs.org/About/termofuse.aspx).

The gateway filters, deduplicates, reformats and caps the reports. The dashboard presents times in Philippine time. This independent project claims no endorsement by either provider. Demo records are fictional.

## Server and firmware

The Node.js server installs [sirv](https://github.com/lukeed/sirv) and [fast-xml-parser](https://github.com/NaturalIntelligence/fast-xml-parser) under MIT. See [package-lock.json](package-lock.json) for exact versions and transitive packages.

[PlatformIO](firmware/platformio.ini) downloads [Arduino-ESP32](https://github.com/espressif/arduino-esp32/tree/2.0.17) (LGPL-2.1-or-later), [ArduinoJson 6.21.5](https://github.com/bblanchon/ArduinoJson/tree/v6.21.5) (MIT) and [WebSockets 2.7.3](https://github.com/Links2004/arduinoWebSockets) (LGPL-2.1). This repository supplies firmware source. Check the libraries' license and relinking requirements before redistributing compiled firmware.
