#include <Arduino.h>
#include <ArduinoJson.h>
#include <HTTPClient.h>
#include <WebServer.h>
#include <WebSocketsServer.h>
#include <WiFi.h>

#if __has_include("tracker_config.h")
#include "tracker_config.h"
#else
#include "config.example.h"
#endif

namespace {
constexpr size_t kMaxBytes = 12000;
constexpr uint32_t kCheckMs = 60000;
constexpr uint32_t kExpireMs = 180000;
WebServer web(80);
WebSocketsServer events(81);
String snapshot;
uint32_t lastGood = 0;
uint32_t lastAttempt = 0;
bool networkUp = false;
bool lastCheckOk = false;

bool ready() {
  return lastCheckOk && snapshot.length() && millis() - lastGood < kExpireMs;
}

bool valid(const String &body) {
  // Parse a read-only copy. The original JSON is forwarded byte-for-byte.
  DynamicJsonDocument doc(24576);
  if (deserializeJson(doc, body, DeserializationOption::NestingLimit(6))) return false;
  JsonArrayConst list = doc["events"].as<JsonArrayConst>();
  if (doc["version"] != 1 || list.isNull() || list.size() > 40 ||
      !doc["generatedAt"].is<uint64_t>() || !doc["truncated"].is<bool>() ||
      !doc["feeds"]["USGS"]["stale"].is<bool>() ||
      !doc["feeds"]["GDACS"]["stale"].is<bool>()) return false;
  for (JsonObjectConst item : list) {
    if (!item["time"].is<uint64_t>() || !item["title"].is<const char *>() ||
        !item["lat"].is<float>() || !item["lon"].is<float>() ||
        item["lat"] < 4 || item["lat"] > 22 || item["lon"] < 116 || item["lon"] > 130)
      return false;
  }
  return true;
}

bool updateSnapshot() {
  WiFiClient client;
  HTTPClient http;
  http.useHTTP10(true);
  http.setConnectTimeout(3000);
  // On a cold cache the gateway may wait 10 seconds for upstream HTTPS.
  http.setTimeout(12000);
  if (!http.begin(client, TRACKER_URL)) return false;
  const int code = http.GET();
  const int bytes = http.getSize();
  if (code != HTTP_CODE_OK || bytes <= 0 || bytes > static_cast<int>(kMaxBytes)) {
    http.end();
    return false;
  }
  String incoming = http.getString();
  http.end();
  if (incoming.length() != static_cast<size_t>(bytes) || !valid(incoming)) return false;
  snapshot = std::move(incoming);
  lastGood = millis();
  return true;
}

void sendSnapshot() {
  web.sendHeader("Access-Control-Allow-Origin", "*"); // public read-only data
  web.sendHeader("Cache-Control", "no-store");
  if (ready()) web.send(200, "application/json", snapshot);
  else web.send(503, "application/json", "{\"error\":\"gateway unavailable\"}");
}

void socketEvent(uint8_t id, WStype_t type, uint8_t *payload, size_t length) {
  if (type != WStype_CONNECTED) return;
  if (length != 3 || memcmp(payload, "/ws", 3) != 0) {
    events.disconnect(id);
    return;
  }
  if (ready()) events.sendTXT(id, snapshot);
}

void registerRoutes() {
  // WebServer retains its route handlers across stop()/begin(). Register once.
  web.on("/api/all", HTTP_GET, sendSnapshot);
  web.on("/health", HTTP_GET, [] {
    web.sendHeader("Cache-Control", "no-store");
    const bool available = ready();
    web.send(available ? 200 : 503, "application/json",
             available ? "{\"relay\":\"ready\"}" : "{\"relay\":\"unavailable\"}");
  });
  web.on("/", HTTP_GET, [] {
    web.send(200, "text/html", "<meta name=viewport content='width=device-width'>"
      "<h1>ESP32-S3 Disaster Tracker</h1><p>Local relay for regional reports. "
      "Check individual feed timestamps in the dashboard.</p>"
      "<a href='/health'>Relay status</a> &middot; <a href='/api/all'>Snapshot</a>");
  });
  events.onEvent(socketEvent);
}

void startServers() {
  web.begin();
  events.begin();
  Serial.print("Relay IP: ");
  Serial.println(WiFi.localIP());
}
}  // namespace

void setup() {
  Serial.begin(115200);
  if (strlen(TRACKER_SSID) == 0) {
    Serial.println("Set Wi-Fi and TRACKER_URL in include/tracker_config.h, then rebuild.");
    return;
  }
  registerRoutes();
  WiFi.persistent(false);
  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);
  WiFi.begin(TRACKER_SSID, TRACKER_PASSWORD);
  Serial.println("Connecting to Wi-Fi");
}

void loop() {
  if (strlen(TRACKER_SSID) == 0) { delay(1000); return; }
  if (WiFi.status() != WL_CONNECTED) {
    if (networkUp) {
      web.stop();
      events.close();
      networkUp = false;
      lastCheckOk = false;
    }
    static uint32_t lastRetry = 0;
    if (millis() - lastRetry >= 30000) {
      lastRetry = millis();
      WiFi.reconnect();
    }
    delay(100);
    return;
  }
  if (!networkUp) {
    startServers();
    lastAttempt = millis() - kCheckMs;
    networkUp = true;
  }
  if (millis() - lastAttempt >= kCheckMs) {
    lastAttempt = millis();
    lastCheckOk = updateSnapshot();
    if (ready()) {
      events.broadcastTXT(snapshot);
      Serial.printf("Snapshot: %u bytes\n", static_cast<unsigned>(snapshot.length()));
    } else {
      events.broadcastTXT("{\"error\":\"gateway unavailable\"}");
      Serial.println("Gateway unavailable. Check URL, firewall and network.");
    }
  }
  web.handleClient();
  events.loop();
  delay(2);
}
