---
sidebar_position: 6
title: Monitoring
description: Monitor your Hive-Pal installation with health checks, Prometheus metrics, Grafana dashboards, and centralized logging.
keywords: [hive-pal monitoring, prometheus metrics, grafana dashboard, application logging]
---

# Monitoring

For a small installation, an uptime check on the health endpoint and `docker compose logs` are enough. Metrics, dashboards and log collection are optional.

## Health Check

```bash
curl http://localhost/api/health
```

It answers `200` when the app works and can reach the database, and `503` when it can't:

```json
{
  "status": "ok",
  "info": {
    "nestjs-app": { "status": "up" },
    "storage": { "status": "up", "overThreshold": false },
    "memory": { "status": "up", "heapOverThreshold": false, "rssOverThreshold": false },
    "database": { "status": "up" }
  }
}
```

Disk and memory are reported but never make the check fail. `overThreshold` turns `true` when the disk is over 90% full. The memory limits are set with `HEALTH_HEAP_MB` (default 512) and `HEALTH_RSS_MB` (default 1024).

## Logs

The app logs to its container output:

```bash
docker compose logs -f app
docker compose logs --since 1h app
```

Set `LOG_LEVEL` to change the amount of detail, e.g. `warn` or `debug`. To send logs to [Grafana Loki](https://grafana.com/oss/loki/) as well, set `LOKI_HOST` to its address, e.g. `http://loki:3100`. They carry the label `app="nestjs"`.

Docker doesn't limit log size by default. To keep logs from filling the disk, add this to the app service:

```yaml
logging:
  driver: json-file
  options:
    max-size: '10m'
    max-file: '5'
```

## Metrics

Prometheus metrics are served at `/metrics` on a separate port (`METRICS_PORT`, default `9100`), **not** on the public port `3000`. Don't publish this port. Scrape it from a Prometheus instance on the same Docker network:

```yaml title="prometheus.yml"
scrape_configs:
  - job_name: 'hive-pal'
    metrics_path: /metrics
    scrape_interval: 15s
    static_configs:
      - targets: ['app:9100'] # the app's service name in your compose file
```

The most useful metrics:

| Metric | Meaning |
|---|---|
| `hivepal_api_calls_total`, `hivepal_api_errors_total` | API requests and errors |
| `hivepal_http_request_duration_seconds` | Response times |
| `hivepal_users`, `hivepal_apiaries`, `hivepal_hives`, `hivepal_queens`, `hivepal_inspections` | Current totals |
| `hivepal_weather_fetches_total` | Weather API requests |

For example, this alert fires when the API returns errors for five minutes:

```yaml title="alerts.yml"
groups:
  - name: hive-pal
    rules:
      - alert: HivePalApiErrors
        expr: sum(rate(hivepal_api_errors_total[5m])) > 0.1
        for: 5m
        labels:
          severity: critical
        annotations:
          summary: Hive-Pal is returning API errors
```

The repository contains Grafana dashboards and data sources in [`grafana/provisioning`](https://github.com/martinhrvn/hive-pal/tree/main/grafana/provisioning) and an example Prometheus configuration in [`prometheus/prometheus.yml`](https://github.com/martinhrvn/hive-pal/blob/main/prometheus/prometheus.yml).

## Frontend Observability (Web Vitals)

The React frontend ships **real-user monitoring** with the
[Grafana Faro Web SDK](https://grafana.com/oss/faro/). It automatically captures
Core Web Vitals (LCP, CLS, INP, FCP, TTFB), frontend errors, and session info in
the browser and sends them to a **Grafana Alloy** `faro.receiver`, which forwards
them to your existing **Loki**. Grafana then visualizes p75 per page (the
"Frontend RUM — Web Vitals (Faro)" row in the **Hive-Pal · Operations** dashboard).

```
Browser (Faro Web SDK)
   │  POST /collect   (LCP/CLS/INP/FCP/TTFB, errors)
   ▼
Grafana Alloy (faro.receiver)
   │  logs
   ▼
Loki  ──►  Grafana (LogQL p75 panels)
```

### Enable on the frontend

Set the collector URL so the backend serves it to the browser via `/env.js`:

```bash
# Public URL of the Alloy faro.receiver, reachable from the browser
VITE_FARO_URL=https://collector.example.com/collect
VITE_FARO_ENVIRONMENT=production
```

When `VITE_FARO_URL` is empty, Faro stays disabled (e.g. local dev). Sentry error
tracking is unaffected — Faro is additive.

### Run the Alloy collector

Alloy runs alongside your monitoring stack (Grafana/Prometheus/Loki). The config
is version-controlled at [`alloy/config.alloy`](https://github.com/martinhrvn/hive-pal/blob/main/alloy/config.alloy):

```alloy
faro.receiver "frontend" {
  server {
    listen_address       = "0.0.0.0"
    listen_port          = 12347
    cors_allowed_origins = ["https://your-frontend.example.com"]
  }
  sourcemaps { download = true }
  output { logs = [loki.write.faro.receiver] }
}

loki.write "faro" {
  endpoint { url = "http://loki:3100/loki/api/v1/push" }
  external_labels = { app = "hivepal-frontend" }
}
```

Add it to your monitoring `docker-compose`:

```yaml
services:
  alloy:
    image: grafana/alloy:latest
    command:
      - run
      - /etc/alloy/config.alloy
      - --server.http.listen-addr=0.0.0.0:12345
    volumes:
      - ./alloy/config.alloy:/etc/alloy/config.alloy:ro
    environment:
      ALLOY_FARO_CORS_ORIGINS: https://your-frontend.example.com
      LOKI_PUSH_URL: http://loki:3100/loki/api/v1/push
    ports:
      - "12347:12347"   # Faro receiver — expose publicly (TLS via your proxy)
```

The Faro receiver on `:12347` must be reachable from users' browsers, so expose
it through your reverse proxy with TLS and keep `cors_allowed_origins` tight.
`VITE_FARO_URL` points at `https://<that-host>/collect`.

### Loki datasource

Grafana provisions a Loki datasource at
[`grafana/provisioning/datasources/loki.yml`](https://github.com/martinhrvn/hive-pal/blob/main/grafana/provisioning/datasources/loki.yml)
(`url: http://loki:3100`). Explore frontend telemetry with:

```logql
{app="hivepal-frontend"}                         # all Faro signals
{app="hivepal-frontend"} | logfmt | kind=`measurement`   # Web Vitals
{app="hivepal-frontend"} | logfmt | kind=`exception`     # frontend errors
```

:::note
The dashboard panels unwrap measurement fields named `value_lcp` / `value_inp` /
`value_cls` and group by `view_name`. Field names can vary across Faro/Alloy
versions — inspect a real measurement log line in **Explore** and adjust the panel
queries if your version differs.
:::
