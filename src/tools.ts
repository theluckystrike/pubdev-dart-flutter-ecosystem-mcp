// Tool registry shared by the stdio and Cloudflare Worker entries.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import {
  getPackageMetrics,
  getPackageScore,
  getPackageVersions,
  getPubPackage,
  InputError,
  REPO,
  searchPubPackages,
} from './core.js';
import type { FetchText } from './types.js';

export const VERSION = '1.0.0';

export const META = {
  alias: 'pubdev-dart-flutter-ecosystem',
  metaDescription:
    'Live Pub.dev API for Dart and Flutter package search, metadata, pub points, pana quality metrics, and version history over MCP.',
  intro:
    'Live Pub.dev package intelligence for Dart and Flutter teams auditing pub points, null-safety, Wasm readiness, licenses, and release history.',
};

export const TOOL_INFO = [
  {
    name: 'search_pub_packages',
    blurb: 'Search the Pub.dev Dart and Flutter catalog by keyword with optional sort order.',
  },
  {
    name: 'get_pub_package',
    blurb: 'Fetch latest pubspec metadata, dependencies, SDK constraints, topics, and discontinuation status.',
  },
  {
    name: 'get_package_score',
    blurb: 'Retrieve Pub.dev quality points, likes, 30-day downloads, publisher, platforms, and Wasm/Dart 3 tags.',
  },
  {
    name: 'get_package_metrics',
    blurb: 'Inspect detailed pana scorecard sections, SPDX licenses, and transitive dependency list.',
  },
  {
    name: 'get_package_versions',
    blurb: 'List published release history with timestamps, retraction flags, and Dart SDK constraints.',
  },
];

const RO = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true } as const;

function ok(data: Record<string, unknown> & { summary: string }) {
  return {
    content: [{ type: 'text' as const, text: `${data.summary}\n\n${JSON.stringify(data, null, 2)}` }],
    structuredContent: data,
  };
}

function fail(e: unknown) {
  const msg = e instanceof Error ? e.message : String(e);
  return {
    isError: true,
    content: [{ type: 'text' as const, text: `${e instanceof InputError ? 'Error' : 'Upstream Pub.dev API error'}: ${msg}` }],
  };
}

const wrap = <A>(fn: (a: A) => Promise<Record<string, unknown> & { summary: string }>) => async (a: A) => {
  try {
    return ok(await fn(a));
  } catch (e) {
    return fail(e);
  }
};

export function createServer(fetchText: FetchText): McpServer {
  const server = new McpServer({ name: REPO, version: VERSION });

  server.registerTool(
    'search_pub_packages',
    {
      title: 'Search Pub.dev packages',
      description: 'Search Pub.dev Dart and Flutter packages by keyword and optional sort order.',
      inputSchema: {
        query: z.string().min(2).describe('Search query (e.g. "dio", "riverpod", "graphql", "platform:web http").'),
        page: z.number().int().min(1).max(100).optional().describe('Results page number (default 1).'),
        sort: z
          .enum(['top', 'text', 'created', 'updated', 'popularity', 'like', 'points'])
          .optional()
          .describe('Optional sort order (default "top").'),
      },
      annotations: { title: 'Search Pub.dev packages', ...RO },
    },
    wrap((a: any) => searchPubPackages(fetchText, a))
  );

  server.registerTool(
    'get_pub_package',
    {
      title: 'Get Pub.dev package metadata',
      description: 'Fetch latest pubspec metadata, dependencies, SDK constraints, topics, and discontinuation status for a Pub.dev package.',
      inputSchema: {
        name: z.string().min(1).describe('Pub.dev package name (e.g. "dio", "flutter_bloc", "http").'),
      },
      annotations: { title: 'Get Pub.dev package metadata', ...RO },
    },
    wrap((a: any) => getPubPackage(fetchText, a))
  );

  server.registerTool(
    'get_package_score',
    {
      title: 'Get Pub.dev package score',
      description: 'Retrieve pub points, like count, 30-day downloads, verified publisher, platform support, and Dart 3/Wasm tags.',
      inputSchema: {
        name: z.string().min(1).describe('Pub.dev package name (e.g. "dio", "provider").'),
      },
      annotations: { title: 'Get Pub.dev package score', ...RO },
    },
    wrap((a: any) => getPackageScore(fetchText, a))
  );

  server.registerTool(
    'get_package_metrics',
    {
      title: 'Get Pub.dev pana quality metrics',
      description: 'Inspect detailed pana scorecard sections, SPDX licenses, dartdoc status, and resolved dependency list for a Pub.dev package.',
      inputSchema: {
        name: z.string().min(1).describe('Pub.dev package name (e.g. "dio", "go_router").'),
      },
      annotations: { title: 'Get Pub.dev pana quality metrics', ...RO },
    },
    wrap((a: any) => getPackageMetrics(fetchText, a))
  );

  server.registerTool(
    'get_package_versions',
    {
      title: 'Get Pub.dev package version history',
      description: 'List published versions of a Pub.dev package in newest-first order with timestamps, retraction status, and SDK constraints.',
      inputSchema: {
        name: z.string().min(1).describe('Pub.dev package name (e.g. "dio", "freezed").'),
        include_prerelease: z.boolean().optional().describe('Include prerelease versions when true (default false).'),
        limit: z.number().int().min(1).max(100).optional().describe('Maximum versions to return (default 20).'),
      },
      annotations: { title: 'Get Pub.dev package version history', ...RO },
    },
    wrap((a: any) => getPackageVersions(fetchText, a))
  );

  return server;
}
