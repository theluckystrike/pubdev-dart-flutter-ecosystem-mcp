import { describe, expect, it } from 'vitest';
import {
  getPackageMetrics,
  getPackageScore,
  getPackageVersions,
  getPubPackage,
  InputError,
  searchPubPackages,
} from '../src/core.js';
import { normalizeProtocolVersion } from '../src/worker.js';
import { TOOL_INFO } from '../src/tools.js';
import type { FetchText } from '../src/types.js';

const SEARCH_JSON = JSON.stringify({
  packages: [{ package: 'dio' }, { package: 'pretty_dio_logger' }],
  next: 'https://pub.dev/api/search?q=dio&page=2',
});

const PKG_JSON = JSON.stringify({
  name: 'dio',
  isDiscontinued: false,
  latest: {
    version: '5.11.1',
    published: '2026-10-15T10:00:00Z',
    archive_sha256: 'deadbeef',
    pubspec: {
      name: 'dio',
      description: 'HTTP networking package for Dart and Flutter.',
      homepage: 'https://github.com/cfug/dio',
      repository: 'https://github.com/cfug/dio',
      topics: ['http', 'network'],
      environment: { sdk: '>=3.0.0 <4.0.0' },
      dependencies: { http_parser: '^4.0.0', meta: '^1.8.0' },
      dev_dependencies: { test: '^1.24.0' },
    },
  },
  versions: [
    { version: '5.10.0', published: '2026-08-01T00:00:00Z', pubspec: { environment: { sdk: '>=3.0.0' } } },
    { version: '5.11.0-beta.1', published: '2026-09-20T00:00:00Z', pubspec: { environment: { sdk: '>=3.0.0' } } },
    { version: '5.11.1', published: '2026-10-15T10:00:00Z', pubspec: { environment: { sdk: '>=3.0.0' } } },
  ],
});

const SCORE_JSON = JSON.stringify({
  grantedPoints: 160,
  maxPoints: 160,
  likeCount: 8380,
  downloadCount30Days: 5529059,
  tags: [
    'publisher:flutter.cn',
    'sdk:dart',
    'sdk:flutter',
    'platform:android',
    'platform:ios',
    'platform:web',
    'is:null-safe',
    'is:dart3-compatible',
    'is:wasm-ready',
    'license:mit',
  ],
  lastUpdated: '2026-12-01T00:00:00Z',
});

const METRICS_JSON = JSON.stringify({
  score: { grantedPoints: 160, maxPoints: 160, likeCount: 8380, downloadCount30Days: 5529059 },
  scorecard: {
    packageName: 'dio',
    packageVersion: '5.11.1',
    updated: '2026-12-01T00:00:00Z',
    dartdocReport: { reportStatus: 'success' },
    panaReport: {
      reportStatus: 'success',
      panaRuntimeInfo: { sdkVersion: '3.7.0' },
      allDependencies: ['async', 'collection', 'http_parser', 'meta'],
      licenses: [{ spdxIdentifier: 'MIT' }],
      report: {
        sections: [
          { id: 'convention', title: 'Follow Dart file conventions', grantedPoints: 30, maxPoints: 30, status: 'passed' },
          { id: 'documentation', title: 'Provide documentation', grantedPoints: 20, maxPoints: 20, status: 'passed' },
        ],
      },
    },
  },
});

const mockFetch: FetchText = async (url) => {
  if (url.includes('/search?')) return SEARCH_JSON;
  if (url.endsWith('/packages/dio/score')) return SCORE_JSON;
  if (url.endsWith('/packages/dio/metrics')) return METRICS_JSON;
  if (url.endsWith('/packages/dio')) return PKG_JSON;
  throw new Error('HTTP 404');
};

describe('pubdev-dart-flutter-ecosystem-mcp', () => {
  it('registers all 5 tools', () => {
    expect(TOOL_INFO).toHaveLength(5);
  });

  it('searches Pub.dev packages', async () => {
    const res = await searchPubPackages(mockFetch, { query: 'dio' });
    expect(res.returned_count).toBe(2);
    expect(res.has_next_page).toBe(true);
    expect(res.packages[0].name).toBe('dio');
  });

  it('rejects short search query', async () => {
    await expect(searchPubPackages(mockFetch, { query: 'd' })).rejects.toThrow(InputError);
  });

  it('fetches package metadata and dependencies', async () => {
    const res = await getPubPackage(mockFetch, { name: 'dio' });
    expect(res.latest_version).toBe('5.11.1');
    expect(res.dependencies).toContain('http_parser');
    expect(res.total_versions).toBe(3);
  });

  it('rejects invalid package name', async () => {
    await expect(getPubPackage(mockFetch, { name: 'bad-name!' })).rejects.toThrow(InputError);
  });

  it('fetches package score and compatibility tags', async () => {
    const res = await getPackageScore(mockFetch, { name: 'dio' });
    expect(res.granted_points).toBe(160);
    expect(res.publisher).toBe('flutter.cn');
    expect(res.is_wasm_ready).toBe(true);
    expect(res.platforms).toContain('ios');
  });

  it('fetches pana quality metrics and licenses', async () => {
    const res = await getPackageMetrics(mockFetch, { name: 'dio' });
    expect(res.package_version).toBe('5.11.1');
    expect(res.licenses).toContain('MIT');
    expect(res.sections).toHaveLength(2);
  });

  it('excludes prereleases by default in get_package_versions', async () => {
    const res = await getPackageVersions(mockFetch, { name: 'dio' });
    expect(res.versions.map((v) => v.version)).toEqual(['5.11.1', '5.10.0']);
  });

  it('includes prereleases when requested', async () => {
    const res = await getPackageVersions(mockFetch, { name: 'dio', include_prerelease: true });
    expect(res.versions).toHaveLength(3);
  });

  it('passes sort parameter in searchPubPackages', async () => {
    const res = await searchPubPackages(mockFetch, { query: 'dio', sort: 'popularity' });
    expect(res.source).toContain('sort=popularity');
  });

  it('normalizes future MCP protocol version headers cleanly', () => {
    const req = new Request('https://example.com/mcp', {
      method: 'POST',
      headers: { 'mcp-protocol-version': '2026-07-28' },
    });
    const out = normalizeProtocolVersion(req);
    expect(out.headers.get('mcp-protocol-version')).not.toBe('2026-07-28');
  });
});
