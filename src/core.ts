import type { FetchText } from './types.js';

export const REPO = 'pubdev-dart-flutter-ecosystem-mcp';
export const BASE_URL = 'https://pub.dev/api';
export const BUNDLE_URL = `https://mcp.zovo.one/buy/bundle?src=gh.${REPO}`;
export const CHECK_URL = 'https://www.mcpstamp.com/check/';
export const SERVICES_URL = 'https://www.mcpstamp.com/services/#audit';
export const FREE_SERVERS_URL = 'https://www.mcpstamp.com/free-servers/';

export class InputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InputError';
  }
}

interface RawPubSearch {
  packages?: Array<{ package: string }>;
  next?: string | null;
}

interface RawPubVersion {
  version: string;
  retracted?: boolean;
  published?: string;
  archive_url?: string;
  archive_sha256?: string;
  pubspec?: {
    name?: string;
    version?: string;
    description?: string;
    homepage?: string;
    repository?: string;
    issue_tracker?: string;
    documentation?: string;
    topics?: string[];
    environment?: Record<string, string>;
    dependencies?: Record<string, unknown>;
    dev_dependencies?: Record<string, unknown>;
  };
}

interface RawPubPackage {
  name: string;
  isDiscontinued?: boolean;
  replacedBy?: string | null;
  latest?: RawPubVersion;
  versions?: RawPubVersion[];
}

interface RawPubScore {
  grantedPoints?: number;
  maxPoints?: number;
  likeCount?: number;
  downloadCount30Days?: number;
  popularityScore?: number | null;
  tags?: string[];
  lastUpdated?: string;
}

interface RawPubMetrics {
  score?: RawPubScore;
  scorecard?: {
    packageName?: string;
    packageVersion?: string;
    runtimeVersion?: string;
    updated?: string;
    dartdocReport?: {
      reportStatus?: string;
    };
    panaReport?: {
      timestamp?: string;
      panaRuntimeInfo?: {
        sdkVersion?: string;
        flutterVersions?: Record<string, string>;
      };
      reportStatus?: string;
      derivedTags?: string[];
      allDependencies?: string[];
      licenses?: Array<{ spdxIdentifier?: string; path?: string }>;
      report?: {
        sections?: Array<{
          id?: string;
          title?: string;
          grantedPoints?: number;
          maxPoints?: number;
          status?: string;
        }>;
      };
    };
  };
}

function sanitizePackageName(name: string): string {
  const clean = name.trim();
  if (!/^[a-zA-Z_][a-zA-Z0-9_]{0,127}$/.test(clean)) {
    throw new InputError(`Invalid Pub.dev package name "${name}". Example: "dio", "provider", "riverpod".`);
  }
  return clean;
}

export async function searchPubPackages(
  fetchText: FetchText,
  args: { query: string; page?: number; sort?: 'top' | 'text' | 'created' | 'updated' | 'popularity' | 'like' | 'points' }
) {
  const query = args.query.trim();
  if (query.length < 2) {
    throw new InputError('Search query must be at least 2 characters.');
  }
  const page = args.page ?? 1;
  const params = new URLSearchParams({ q: query, page: String(page) });
  if (args.sort) params.set('sort', args.sort);
  const url = `${BASE_URL}/search?${params.toString()}`;
  const raw = JSON.parse(await fetchText(url, { cacheTtl: 1800 })) as RawPubSearch;
  const packages = (raw.packages ?? []).map((p) => ({
    name: p.package,
    pub_url: `https://pub.dev/packages/${p.package}`,
  }));
  return {
    summary: `Found ${packages.length} Pub.dev packages for "${query}" on page ${page}.`,
    query,
    page,
    sort: args.sort ?? 'top',
    returned_count: packages.length,
    has_next_page: Boolean(raw.next),
    packages,
    source: url,
  };
}

export async function getPubPackage(fetchText: FetchText, args: { name: string }) {
  const name = sanitizePackageName(args.name);
  const url = `${BASE_URL}/packages/${encodeURIComponent(name)}`;
  const raw = JSON.parse(await fetchText(url, { cacheTtl: 1800 })) as RawPubPackage;
  const latest = raw.latest;
  const pubspec = latest?.pubspec ?? {};
  const deps = Object.keys(pubspec.dependencies ?? {});
  const devDeps = Object.keys(pubspec.dev_dependencies ?? {});
  return {
    summary: `${raw.name} v${latest?.version ?? 'unknown'} (${raw.versions?.length ?? 0} versions, ${deps.length} dependencies${raw.isDiscontinued ? ', DISCONTINUED' : ''}).`,
    name: raw.name,
    latest_version: latest?.version ?? null,
    published: latest?.published ?? null,
    is_discontinued: Boolean(raw.isDiscontinued),
    replaced_by: raw.replacedBy ?? null,
    description: pubspec.description ?? null,
    homepage: pubspec.homepage ?? null,
    repository: pubspec.repository ?? null,
    issue_tracker: pubspec.issue_tracker ?? null,
    documentation: pubspec.documentation ?? null,
    topics: pubspec.topics ?? [],
    environment: pubspec.environment ?? {},
    dependencies: deps,
    dev_dependencies: devDeps,
    total_versions: raw.versions?.length ?? 0,
    archive_sha256: latest?.archive_sha256 ?? null,
    pub_url: `https://pub.dev/packages/${raw.name}`,
    source: url,
  };
}

export async function getPackageScore(fetchText: FetchText, args: { name: string }) {
  const name = sanitizePackageName(args.name);
  const url = `${BASE_URL}/packages/${encodeURIComponent(name)}/score`;
  const raw = JSON.parse(await fetchText(url, { cacheTtl: 1800 })) as RawPubScore;
  const tags = raw.tags ?? [];
  const publisherTag = tags.find((t) => t.startsWith('publisher:'))?.slice('publisher:'.length) ?? null;
  const platforms = tags.filter((t) => t.startsWith('platform:')).map((t) => t.slice('platform:'.length));
  const sdks = tags.filter((t) => t.startsWith('sdk:')).map((t) => t.slice('sdk:'.length));
  const licenses = tags.filter((t) => t.startsWith('license:')).map((t) => t.slice('license:'.length));
  return {
    summary: `${name} scored ${raw.grantedPoints ?? 0}/${raw.maxPoints ?? 160} pub points, ${(raw.likeCount ?? 0).toLocaleString('en-US')} likes, and ${(raw.downloadCount30Days ?? 0).toLocaleString('en-US')} 30-day downloads.`,
    name,
    granted_points: raw.grantedPoints ?? 0,
    max_points: raw.maxPoints ?? 0,
    like_count: raw.likeCount ?? 0,
    download_count_30_days: raw.downloadCount30Days ?? 0,
    publisher: publisherTag,
    sdks,
    platforms,
    licenses,
    is_null_safe: tags.includes('is:null-safe'),
    is_dart3_compatible: tags.includes('is:dart3-compatible'),
    is_wasm_ready: tags.includes('is:wasm-ready'),
    tags,
    last_updated: raw.lastUpdated ?? null,
    source: url,
  };
}

export async function getPackageMetrics(fetchText: FetchText, args: { name: string }) {
  const name = sanitizePackageName(args.name);
  const url = `${BASE_URL}/packages/${encodeURIComponent(name)}/metrics`;
  const raw = JSON.parse(await fetchText(url, { cacheTtl: 1800 })) as RawPubMetrics;
  const score = raw.score ?? {};
  const pana = raw.scorecard?.panaReport;
  const sections = (pana?.report?.sections ?? []).map((s) => ({
    id: s.id ?? null,
    title: s.title ?? null,
    granted_points: s.grantedPoints ?? 0,
    max_points: s.maxPoints ?? 0,
    status: s.status ?? null,
  }));
  const licenses = (pana?.licenses ?? []).map((l) => l.spdxIdentifier).filter(Boolean);
  return {
    summary: `${name} v${raw.scorecard?.packageVersion ?? 'unknown'} metrics: ${score.grantedPoints ?? 0}/${score.maxPoints ?? 160} pub points across ${sections.length} pana sections and ${(pana?.allDependencies ?? []).length} resolved dependencies.`,
    name,
    package_version: raw.scorecard?.packageVersion ?? null,
    updated: raw.scorecard?.updated ?? null,
    granted_points: score.grantedPoints ?? 0,
    max_points: score.maxPoints ?? 0,
    like_count: score.likeCount ?? 0,
    download_count_30_days: score.downloadCount30Days ?? 0,
    pana_status: pana?.reportStatus ?? null,
    dartdoc_status: raw.scorecard?.dartdocReport?.reportStatus ?? null,
    analyzed_sdk_version: pana?.panaRuntimeInfo?.sdkVersion ?? null,
    licenses,
    all_dependencies_count: pana?.allDependencies?.length ?? 0,
    all_dependencies: (pana?.allDependencies ?? []).slice(0, 50),
    sections,
    source: url,
  };
}

export async function getPackageVersions(
  fetchText: FetchText,
  args: { name: string; include_prerelease?: boolean; limit?: number }
) {
  const name = sanitizePackageName(args.name);
  const includePrerelease = args.include_prerelease ?? false;
  const limit = Math.min(Math.max(args.limit ?? 20, 1), 100);
  const url = `${BASE_URL}/packages/${encodeURIComponent(name)}`;
  const raw = JSON.parse(await fetchText(url, { cacheTtl: 1800 })) as RawPubPackage;
  const allVersions = [...(raw.versions ?? [])].reverse();
  const filtered = includePrerelease ? allVersions : allVersions.filter((v) => !v.version.includes('-'));
  const sliced = filtered.slice(0, limit).map((v) => ({
    version: v.version,
    published: v.published ?? null,
    retracted: Boolean(v.retracted),
    sdk_constraint: v.pubspec?.environment?.sdk ?? null,
    archive_sha256: v.archive_sha256 ?? null,
  }));
  return {
    summary: `${name} has ${allVersions.length} total versions (returning ${sliced.length}${includePrerelease ? ', including prereleases' : ', stable only'}).`,
    name: raw.name,
    latest_version: raw.latest?.version ?? null,
    total_versions: allVersions.length,
    returned_count: sliced.length,
    include_prerelease: includePrerelease,
    versions: sliced,
    source: url,
  };
}
