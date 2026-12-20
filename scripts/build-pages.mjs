// Builds one tree of the GitHub Pages artifact: the site (landing page, component showcase,
// demo site, guides) with every theme's stylesheet beside it.
//
//   node scripts/build-pages.mjs            → site/dist: the site for the root
//   node scripts/build-pages.mjs --snapshot → the same tree, built as one release's snapshot
//   SITE_BASE=/my-repo/ node scripts/…      → another base path, see below
//
// The site has a domain of its own (css-themes.empty-tortilla.com), so it is served from `/`,
// and that is the base path everywhere: in Actions as on a laptop, where `pnpm pages:preview`
// serves the same tree the workflow uploads. Nothing is derived from the repository's name. A
// copy published without a domain, at `<owner>.github.io/<repo>/`, has to say so:
// SITE_BASE=/<repo>/ and SITE_URL (the public address, which site/vite.config.ts otherwise
// knows) wherever this script and scripts/site-versions.mjs run.
//
// A deploy holds two kinds of tree, and a tree only works at the base path it was built for:
//
//   latest    at `<base>`              the site of the default branch
//   snapshot  at `<base>v/<version>/`  the whole site as it was at a release: its themes, its
//                                      components (the version of @empty-tortilla/core that
//                                      release was written for) and its guides
//
// A snapshot is kept out of search results, and SITE_ROOT tells it where the latest site is,
// which is where its version picker reads versions.json. `--snapshot` builds from the source
// that is checked out: the version is package.json's (`--snapshot=<version>` names another,
// to try things out). The output is site/dist whatever the kind, with a build.json that says
// what it was built as.
//
// The After release workflow builds the snapshot of each release and attaches it to the
// GitHub Release; scripts/site-versions.mjs decides at every deploy which trees it is made
// of, and puts them together.
import { execSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const siteDist = path.join(root, 'site/dist');
const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));

// A version becomes a folder and a part of every URL under it: semver, with no build metadata.
const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(-[0-9A-Za-z-]+(\.[0-9A-Za-z-]+)*)?$/;

/** What is asked for: the kind of tree and the version it shows. */
function options() {
  let kind = 'latest';
  let named;
  for (const arg of process.argv.slice(2)) {
    if (arg === '--snapshot') kind = 'snapshot';
    else if (arg.startsWith('--snapshot=')) {
      kind = 'snapshot';
      named = arg.slice('--snapshot='.length);
    } else throw new Error(`Unknown argument: ${arg}`);
  }
  if (kind === 'snapshot') {
    const version = named ?? pkg.version;
    if (!SEMVER.test(version)) throw new Error(`Not a version: "${version}"`);
    return { kind, version };
  }
  return { kind, version: process.env.SITE_VERSION ?? pkg.version };
}

/** The base path of the latest site: `/`, or SITE_BASE with a slash at its end. */
function siteBase() {
  return process.env.SITE_BASE ? process.env.SITE_BASE.replace(/\/?$/, '/') : '/';
}

const { kind, version } = options();
const rootBase = siteBase();
const base = kind === 'snapshot' ? `${rootBase}v/${version}/` : rootBase;
const run = (cmd, env = {}) =>
  execSync(cmd, { cwd: root, stdio: 'inherit', env: { ...process.env, ...env } });

// Every stylesheet is parsed before anything is published: a site with a broken theme on it
// is not one to deploy.
run('node scripts/build.mjs --check');
// The site's public address, for canonical links and the sitemap, is the site build's own
// business (site/vite.config.ts); a SITE_URL set here reaches it with the environment.
run('pnpm exec vite build --config site/vite.config.ts', {
  SITE_BASE: base,
  SITE_ROOT: rootBase,
  ...(kind === 'snapshot' && { SITE_VERSION: version }),
});
if (!existsSync(path.join(siteDist, 'index.html'))) {
  throw new Error(`The site build produced nothing at ${siteDist}`);
}

// What the tree was built as. Its pages only work at that base, so scripts/site-versions.mjs
// checks it before putting the tree into a deploy.
writeFileSync(
  path.join(siteDist, 'build.json'),
  `${JSON.stringify({ kind, version, base, root: rootBase }, null, 2)}\n`,
);

if (kind === 'latest') {
  // versions.json with no releases yet, so the tree is deployable as it is: the version
  // picker finds a file. The deploy runs the script again, with the releases.
  run('node scripts/site-versions.mjs --latest-only');
  console.log(`\nPages artifact ready at ${siteDist} (base ${base})`);
} else {
  console.log(
    `\nSnapshot of ${version} ready at ${siteDist} (to be served at ${base}; the latest site at ${rootBase})`,
  );
}
