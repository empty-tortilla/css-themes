// What the release scripts share: the package that is published, and whether npm gives out a
// version of it. It is imported (release-plan.mjs, release-stage.mjs, release-wait.mjs): run
// on its own it does nothing.
import { readFileSync } from 'node:fs';
import path from 'node:path';

export const root = path.resolve(import.meta.dirname, '..');
export const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'));

/** The package as the commit checked out has it: its name, and the version it holds. */
export const readPackage = () => readJson(path.join(root, 'package.json'));

/** Where a maintainer approves or rejects what is staged. */
export const STAGED_PACKAGES = 'npmjs.com → account settings → Staged Packages';

/**
 * The status the Release workflow puts on the commit it staged: pending once the package is
 * staged from it, success once npm gives it out.
 */
export const STATUS_CONTEXT = 'npm';

// The registry the package is published to (setup-node's `registry-url` in the workflow).
const registry = (process.env.npm_config_registry ?? 'https://registry.npmjs.org').replace(
  /\/$/,
  '',
);

/**
 * Whether npm gives out a version of a package: whether it can be installed. A staged version
 * cannot, until it is approved, and a package whose first version is staged has only a
 * placeholder there (0.0.0-stage).
 */
export async function onNpm(name, version) {
  const response = await fetch(`${registry}/${name.replace('/', '%2f')}`, {
    // The short form of the package's document: its versions, without their readmes.
    headers: { accept: 'application/vnd.npm.install-v1+json' },
  }).catch((error) => {
    // fetch says "fetch failed", and why is in the cause.
    throw new Error(
      `The registry did not answer for ${name} (${error.cause?.message ?? error.message})`,
    );
  });
  if (response.status === 404) return false;
  if (!response.ok) throw new Error(`The registry answered ${response.status} for ${name}`);
  const { versions = {} } = await response.json();
  return Object.hasOwn(versions, version);
}
