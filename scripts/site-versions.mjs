// Puts the released snapshots under the latest site and writes versions.json. It works on
// the output of `pnpm pages:build` (site/dist), so it runs after it.
//
//   node scripts/site-versions.mjs               → in Actions: the snapshots attached to the
//                                                  GitHub Releases; anywhere else: no releases
//   node scripts/site-versions.mjs --from <dir>  → the snapshots in <dir>, no network
//   node scripts/site-versions.mjs --latest-only → no releases (scripts/build-pages.mjs runs
//                                                  this, so its output is deployable as it is)
//   SITE_MAX_VERSIONS=20                         → how many releases a deploy keeps, newest first
//
// GitHub Pages is one artifact, replaced whole at every deploy: nothing stays from the deploy
// before. So each release's snapshot (`scripts/build-pages.mjs --snapshot`: the whole site of
// that version) is kept as an asset of its GitHub Release, put there by the After release
// workflow, and every deploy puts them back under the latest site:
//
//   release tag   v<version>                 v0.1.0
//   asset         site-<version>.tar.gz      site-0.1.0.tar.gz, the snapshot's files at the
//                                            top of the archive
//   unpacked to   site/dist/v/<version>/     served at <base>v/0.1.0/
//
// versions.json, at the site root, is what the version picker reads (site/src/versions.ts):
//
//   {
//     "latest": { "version": "0.1.0", "path": "" },
//     "releases": [
//       { "version": "0.1.0", "path": "v/0.1.0/" },
//       { "version": "0.0.9", "path": "v/0.0.9/" }
//     ]
//   }
//
// `latest` is the site at the root, built from the default branch; its version is
// package.json's there. `releases` are the snapshots in this deploy, newest first. Each
// `path` is relative to the site root and ends with a slash (the root's is empty).
//
// At most SITE_MAX_VERSIONS snapshots go into a deploy (a Pages site may not pass 1 GB). A
// snapshot that cannot be had (a missing or broken asset, one built for another base path) is
// left out with a warning and the deploy goes on. Not being able to list the releases at all
// stops it: deploying then would take every version off the site.
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const siteDist = path.join(root, 'site/dist');
const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));

// A version becomes a folder and a part of every URL under it: semver, with no build metadata.
const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(-[0-9A-Za-z-]+(\.[0-9A-Za-z-]+)*)?$/;
const TAG_PREFIX = 'v';
const assetName = (version) => `site-${version}.tar.gz`;
const ASSET = /^site-(.+)\.tar\.gz$/;

// In Actions a warning or an error is an annotation on the run, and an annotation is one line.
const inActions = process.env.GITHUB_ACTIONS === 'true';
const warn = (message) => console.warn(inActions ? `::warning::${message}` : `warning: ${message}`);
/** What a failed command said (its stderr), or the error's own message, on one line. */
const reasonOf = (error) =>
  String(error.stderr || error.message)
    .trim()
    .replace(/\s*\n\s*/g, '; ');

function options() {
  const args = process.argv.slice(2);
  const found = { from: undefined, latestOnly: false };
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '--latest-only') found.latestOnly = true;
    else if (args[i] === '--from' && args[i + 1]) {
      i += 1;
      found.from = args[i];
    } else if (args[i].startsWith('--from=')) found.from = args[i].slice('--from='.length);
    else throw new Error(`Unknown argument: ${args[i]}`);
  }
  return found;
}

/** The base path of the latest site: the rule scripts/build-pages.mjs builds it with. */
function siteBase() {
  return process.env.SITE_BASE ? process.env.SITE_BASE.replace(/\/?$/, '/') : '/';
}

function maxVersions() {
  const asked = process.env.SITE_MAX_VERSIONS;
  if (asked === undefined || asked === '') return 20;
  const count = Number(asked);
  if (!Number.isInteger(count) || count < 0) {
    throw new Error(`SITE_MAX_VERSIONS is not a count: "${asked}"`);
  }
  return count;
}

/**
 * Semver order, oldest first. A prerelease is older than its release; two prereleases
 * compare part by part: numbers as numbers and below words, words by their characters, and
 * with all else equal the one with fewer parts is older.
 */
function compareVersions(a, b) {
  const parse = (version) => {
    const dash = version.indexOf('-');
    return {
      core: (dash < 0 ? version : version.slice(0, dash)).split('.').map(Number),
      pre: dash < 0 ? [] : version.slice(dash + 1).split('.'),
    };
  };
  const x = parse(a);
  const y = parse(b);
  for (let i = 0; i < 3; i += 1) {
    if (x.core[i] !== y.core[i]) return x.core[i] - y.core[i];
  }
  if (!x.pre.length || !y.pre.length) return (x.pre.length ? 0 : 1) - (y.pre.length ? 0 : 1);
  for (let i = 0; i < Math.max(x.pre.length, y.pre.length); i += 1) {
    const p = x.pre[i];
    const q = y.pre[i];
    if (p === undefined) return -1;
    if (q === undefined) return 1;
    if (p === q) continue;
    const pNumber = /^\d+$/.test(p);
    const qNumber = /^\d+$/.test(q);
    if (pNumber && qNumber) return Number(p) - Number(q);
    if (pNumber !== qNumber) return pNumber ? -1 : 1;
    return p < q ? -1 : 1;
  }
  return 0;
}

const capture = (command, args) =>
  execFileSync(command, args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    maxBuffer: 64 * 1024 * 1024,
  });

/** The snapshots in a folder: every `site-<version>.tar.gz` in it. */
function snapshotsInFolder(dir) {
  const folder = path.resolve(dir);
  if (!existsSync(folder)) throw new Error(`--from: no folder at ${folder}`);
  const found = [];
  for (const name of readdirSync(folder)) {
    const version = ASSET.exec(name)?.[1];
    if (version === undefined) continue;
    if (!SEMVER.test(version)) {
      warn(`${name} is not named after a version: left out`);
      continue;
    }
    found.push({ version, archive: () => path.join(folder, name) });
  }
  return found;
}

/**
 * The snapshots attached to the repository's releases: the published releases tagged
 * `v<version>` that carry `site-<version>.tar.gz`. An archive is downloaded
 * only when it is asked for.
 */
function snapshotsInReleases(repo, downloads) {
  let listing;
  try {
    // One line per published release: its tag, then its asset names, tab-separated.
    listing = capture('gh', [
      'api',
      '--paginate',
      `repos/${repo}/releases?per_page=100`,
      '--jq',
      '.[] | select(.draft | not) | [.tag_name] + [.assets[].name] | @tsv',
    ]);
  } catch (error) {
    // Deploying without the list would take every version off the site: the run stops.
    throw new Error(`Could not list the releases of ${repo}: ${reasonOf(error)}`, {
      cause: error,
    });
  }
  const found = [];
  for (const line of listing.split('\n')) {
    const [tag, ...assets] = line.split('\t');
    if (!tag.startsWith(TAG_PREFIX)) continue;
    const version = tag.slice(TAG_PREFIX.length);
    if (!SEMVER.test(version) || !assets.includes(assetName(version))) continue;
    found.push({
      version,
      archive: () => {
        const dir = path.join(downloads, version);
        mkdirSync(dir, { recursive: true });
        const download = () =>
          capture('gh', [
            'release',
            'download',
            tag,
            '--repo',
            repo,
            '--pattern',
            assetName(version),
            '--dir',
            dir,
            '--clobber',
          ]);
        // Once more on a failure: one dropped connection should not take a version off the site.
        try {
          download();
        } catch {
          download();
        }
        return path.join(dir, assetName(version));
      },
    });
  }
  return found;
}

/**
 * Unpacks one snapshot into site/dist/v/<version>/. Throws, leaving nothing behind,
 * when the archive is not a snapshot that can be served from there.
 */
function unpack(archive, version, base) {
  const names = capture('tar', ['-tzf', archive]).split('\n').filter(Boolean);
  // Nothing may land outside the snapshot's own folder.
  const outside = names.find((name) => path.isAbsolute(name) || name.split('/').includes('..'));
  if (outside) throw new Error(`the entry "${outside}" would be written outside its folder`);
  // A link can point anywhere, and what is written through it lands there. A site has none.
  const link = capture('tar', ['-tvzf', archive])
    .split('\n')
    .find((line) => /^[lh]/.test(line));
  if (link) throw new Error(`it holds a link (${link.trim()})`);

  const target = path.join(siteDist, 'v', version);
  rmSync(target, { recursive: true, force: true });
  mkdirSync(target, { recursive: true });
  try {
    capture('tar', ['-xzf', archive, '-C', target]);
    if (!existsSync(path.join(target, 'index.html'))) throw new Error('it has no index.html');
    // A snapshot's pages carry the base path they were built for and only work there.
    const record = path.join(target, 'build.json');
    const built = existsSync(record) ? JSON.parse(readFileSync(record, 'utf8')) : {};
    const wanted = `${base}v/${version}/`;
    if (built.version !== version || built.base !== wanted) {
      throw new Error(
        `it was built as ${built.version ?? 'an unknown version'} for ${built.base ?? 'an unknown base'}, and would be served at ${wanted}: build it again (run the After release workflow by hand with this version)`,
      );
    }
  } catch (error) {
    rmSync(target, { recursive: true, force: true });
    throw error;
  }
}

function main() {
  const { from, latestOnly } = options();
  if (!existsSync(path.join(siteDist, 'index.html'))) {
    throw new Error(`No site at ${siteDist}: run \`pnpm pages:build\` first`);
  }
  const base = siteBase();
  const keep = maxVersions();
  const repo = process.env.GITHUB_REPOSITORY;
  const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;

  // Snapshots from an earlier run are not this deploy's.
  rmSync(path.join(siteDist, 'v'), { recursive: true, force: true });

  const releases = [];
  const downloads = mkdtempSync(path.join(os.tmpdir(), 'site-versions-'));
  try {
    let source;
    let candidates = [];
    if (latestOnly) {
      source = 'none asked for (--latest-only)';
    } else if (from) {
      source = `the folder ${path.resolve(from)}`;
      candidates = snapshotsInFolder(from);
    } else if (repo && token) {
      source = `the releases of ${repo}`;
      candidates = snapshotsInReleases(repo, downloads);
    } else {
      source = 'none: not in GitHub Actions and no --from <dir>';
    }
    candidates.sort((a, b) => compareVersions(b.version, a.version));
    console.log(`Snapshots: ${source}`);

    const leftOut = candidates.slice(keep).map(({ version }) => version);
    if (leftOut.length) {
      console.log(
        `Keeping the ${keep} newest (SITE_MAX_VERSIONS); left out: ${leftOut.join(', ')}`,
      );
    }
    for (const { version, archive } of candidates.slice(0, keep)) {
      try {
        unpack(archive(), version, base);
        releases.push({ version, path: `v/${version}/` });
        console.log(`  ${version} → ${base}v/${version}/`);
      } catch (error) {
        warn(`The snapshot of ${version} is left out: ${reasonOf(error)}`);
      }
    }
  } finally {
    rmSync(downloads, { recursive: true, force: true });
  }

  const versions = {
    latest: { version: process.env.SITE_VERSION ?? pkg.version, path: '' },
    releases,
  };
  writeFileSync(path.join(siteDist, 'versions.json'), `${JSON.stringify(versions, null, 2)}\n`);
  const listed = releases.map(({ version }) => version).join(', ');
  console.log(
    `versions.json: latest ${versions.latest.version}, ${releases.length} ${releases.length === 1 ? 'release' : 'releases'}${listed ? ` (${listed})` : ''}`,
  );
}

try {
  main();
} catch (error) {
  console.error(inActions ? `::error::${error.message}` : `error: ${error.message}`);
  process.exitCode = 1;
}
