# Pub.dev Dart and Flutter package registry MCP server

Live Pub.dev API package intelligence for Dart and Flutter search, pubspec metadata, pub points, pana quality metrics, and release version histories over Model Context Protocol (MCP). Mobile and cross-platform teams can verify Wasm readiness, null-safety, verified publishers, and SPDX licenses with zero API keys. It connects immediately.

## Hosted endpoint

Point any Streamable HTTP MCP client at the free hosted Cloudflare Worker endpoint.

```text
https://pubdev-dart-flutter-ecosystem-mcp.lipmichal.workers.dev/mcp
```

## Available tools

| Tool | Purpose |
| --- | --- |
| `search_pub_packages` | Search the Pub.dev catalog by keyword with optional sort order |
| `get_pub_package` | Fetch latest pubspec metadata, dependencies, SDK constraints, topics, and discontinuation status |
| `get_package_score` | Retrieve pub points, likes, 30-day downloads, publisher, platforms, and Dart 3 or Wasm tags |
| `get_package_metrics` | Inspect pana scorecard sections, SPDX licenses, dartdoc status, and resolved dependencies |
| `get_package_versions` | List release history in newest-first order with retraction flags and SDK constraints |

## Client configuration

Add the remote URL to Claude Desktop, Cursor, or VS Code MCP settings.

```json
{
  "mcpServers": {
    "pubdev-dart-flutter": {
      "url": "https://pubdev-dart-flutter-ecosystem-mcp.lipmichal.workers.dev/mcp"
    }
  }
}
```

## Run locally over stdio

You can also run this server locally on Node 20 or newer over stdio.

```bash
npm install
npm run build
npm start
```

## Compliance and reliability

Every upstream request queries `pub.dev/api/` with a polite `User-Agent` header (`mcpstamp-pubdev/1.0 (hello@mcpstamp.com)`) and automatic retry on transient network or 5xx faults. Cloudflare edge caching applies only to HTTP 2xx responses, so upstream errors don't stick in cache. All five tools declare read-only, non-destructive, idempotent, open-world annotations, and the Worker negotiates protocol version `2026-07-28` down to the SDK version cleanly.

## More MCP Servers and Readiness Check

This server belongs to the public MCP directory maintained by MCPStamp and Zovo.

- [Free live-data MCP directory](https://www.mcpstamp.com/free-servers/) with hosted keyless endpoints and client setup guides.
- [Free MCP readiness checker](https://www.mcpstamp.com/check/) to score any MCP server for Claude, ChatGPT, and registry submission.
- [MCP Readiness Audit ($490)](https://www.mcpstamp.com/services/#audit) for teams shipping a production server who want a hands-on security, schema, and store review.
- [Zovo Pro MCP Bundle ($39 one-time)](https://mcp.zovo.one/buy/bundle?src=gh.pubdev-dart-mcp) with hosted commercial servers and priority endpoints.
