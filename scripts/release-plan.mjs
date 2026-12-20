// Decides what a run of the Release workflow does. It reads; it changes nothing.
//
//   node scripts/release-plan.mjs → says what a run would do from the commit checked out
//
// One tag marks a release: `v<version>`, the tag the site finds its snapshots by
// (scripts/site-versions.mjs). The Release workflow puts it, with its GitHub Release, on the
// commit it released. That commit is not on the default branch: the workflow makes it on
// `release/v<version>`, out of the branch and `changeset version`, and a pull request brings
// it back. So whether something is released already is asked of the files, not of the history:
//
//   - The version in package.json has its tag, and the files here are the files at that tag:
//     this is that release, merged back. Nothing to release.
//   - Otherwise the pending changesets name the next version. If that version has its tag, it
//     is released and its pull request is not merged yet: an error, since releasing now would
//     publish the same version from other files.
//   - No pending changeset: nothing says which version the changes make. An error too.
//
// A version to release is not released in one move. The workflow stages the package on npm,
// and it is published when a maintainer approves it there. So the plan also says how far that
// version has come, its `phase`:
//
//   - `stage`: npm does not give it out, and nothing says it is staged. The run makes the
//     release's commit, stages the package from it and waits for the approval.
//   - `wait`: it is staged and not approved yet. Two things say staged: the commit on the
//     release branch has the status the workflow gives it once the package is staged from it,
//     and that branch's pull request is open. Closing the pull request gives the release up,
//     and the next run stages anew.
//   - `finish`: npm gives out the package at that version. The run tags the commit that was
//     staged, and the rest follows.
//
// In Actions the decision goes to $GITHUB_OUTPUT (`phase`, which is `none` when there is
// nothing to release; otherwise also `version`, `tag` and `branch`, and for `wait` and
// `finish` the `sha` of the commit that was staged) and one line of it to the run's summary.
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { onNpm, readJson, readPackage, root, STATUS_CONTEXT } from './release-packages.mjs';

const pkg = readPackage();
const tagOf = (version) => `v${version}`;
const branchOf = (version) => `release/v${version}`;
const inActions = process.env.GITHUB_ACTIONS === 'true';

const git = (...args) => spawnSync('git', args, { cwd: root, encoding: 'utf8' });

/** What a `gh` call printed. It needs a login, or GH_TOKEN and GH_REPO as the workflow sets them. */
function gh(what, ...args) {
  const { status, stdout, stderr, error } = spawnSync('gh', args, { cwd: root, encoding: 'utf8' });
  if (status !== 0) {
    throw new Error(
      `Could not read ${what} from GitHub: ${(stderr || error?.message || '').trim()}`,
    );
  }
  return stdout.trim();
}

function hasTag(tag) {
  return git('rev-parse', '--quiet', '--verify', `refs/tags/${tag}^{commit}`).status === 0;
}

/** Whether the commit checked out holds the same files as a tag (its history may differ). */
function sameFilesAs(tag) {
  const { status, stderr } = git('diff', '--quiet', `refs/tags/${tag}`, 'HEAD', '--');
  if (status === 0) return true;
  if (status === 1) return false;
  throw new Error(`Could not compare the files with ${tag}: ${stderr.trim()}`);
}

/** The commit a branch is at on the remote, or nothing when the remote has no such branch. */
function remoteHead(branch) {
  const { status, stdout, stderr } = git(
    'ls-remote',
    '--exit-code',
    'origin',
    `refs/heads/${branch}`,
  );
  // 2 is `--exit-code` saying that nothing matched.
  if (status === 2) return undefined;
  if (status !== 0) throw new Error(`Could not ask the remote for ${branch}: ${stderr.trim()}`);
  return stdout.split(/\s/)[0];
}

/** Whether the workflow has said, on a commit, that the package was staged from it. */
function saidStaged(sha) {
  const count = gh(
    `the statuses of ${sha}`,
    'api',
    `repos/{owner}/{repo}/commits/${sha}/status`,
    '--jq',
    `[.statuses[] | select(.context == "${STATUS_CONTEXT}")] | length`,
  );
  return count !== '0';
}

function hasOpenPullRequest(branch) {
  const count = gh(
    `the pull requests of ${branch}`,
    'pr',
    'list',
    '--head',
    branch,
    '--state',
    'open',
    '--json',
    'number',
    '--jq',
    'length',
  );
  return count !== '0';
}

/**
 * The version the pending changesets give the package, or nothing when no changeset is
 * pending.
 */
function nextVersion() {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'release-plan-'));
  const file = path.join(dir, 'plan.json');
  try {
    // `changeset status` joins --output to the folder it runs in: a relative path.
    const status = spawnSync(
      path.join(root, 'node_modules/.bin/changeset'),
      ['status', '--output', path.relative(root, file)],
      { cwd: root, encoding: 'utf8' },
    );
    if (status.status !== 0 || !existsSync(file)) {
      const said = `${status.stdout ?? ''}${status.stderr ?? ''}`.trim() || status.error?.message;
      throw new Error(`\`changeset status\` failed: ${said}`);
    }
    const { releases } = readJson(file);
    return releases.find((r) => r.name === pkg.name && r.type !== 'none')?.newVersion;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

async function plan() {
  const current = pkg.version;
  const released = hasTag(tagOf(current));
  if (released && sameFilesAs(tagOf(current))) {
    return {
      phase: 'none',
      reason: `Nothing to release: ${current} is released (${tagOf(current)}) and this is the same as its tag.`,
    };
  }
  const version = nextVersion();
  if (version === undefined) {
    throw new Error(
      released
        ? `There are changes since ${tagOf(current)} and no changeset says which version they make: add one with \`pnpm changeset\`.`
        : `No changeset says which version to release: add one with \`pnpm changeset\`.`,
    );
  }
  if (hasTag(tagOf(version))) {
    throw new Error(
      `${version} is released already (${tagOf(version)}) and this branch does not have it yet: merge the pull request from ${branchOf(version)} first.`,
    );
  }
  const release = { version, tag: tagOf(version), branch: branchOf(version) };
  const published = await onNpm(pkg.name, version);
  const sha = remoteHead(release.branch);
  const staged = sha !== undefined && saidStaged(sha);
  if (published) {
    // The tag goes on the commit the package was made from, and only the workflow's own word
    // on a commit says which one that is.
    if (!staged) {
      const why =
        sha === undefined
          ? `there is no ${release.branch}`
          : `the commit on ${release.branch} is not one the Release workflow staged`;
      throw new Error(
        `${version} is on npm, and ${why}: nothing says which commit it was published from. Tag that commit by hand (${release.tag}).`,
      );
    }
    return {
      phase: 'finish',
      ...release,
      sha,
      reason: `To finish: ${version} is on npm (tag ${release.tag} goes on ${sha.slice(0, 7)}, the commit on ${release.branch}).`,
    };
  }
  if (staged && hasOpenPullRequest(release.branch)) {
    return {
      phase: 'wait',
      ...release,
      sha,
      reason: `${version} is staged on npm and waits for its approval.`,
    };
  }
  return {
    phase: 'stage',
    ...release,
    reason: `To release: ${version} (${current} is the version here; tag ${release.tag}, branch ${release.branch}).`,
  };
}

try {
  const { reason, ...outputs } = await plan();
  console.log(reason);
  if (process.env.GITHUB_OUTPUT) {
    const lines = Object.entries(outputs).map(([key, value]) => `${key}=${value}\n`);
    appendFileSync(process.env.GITHUB_OUTPUT, lines.join(''));
  }
  if (process.env.GITHUB_STEP_SUMMARY)
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${reason}\n`);
} catch (error) {
  // In Actions an error is an annotation on the run, and an annotation is one line.
  const message = error.message.replace(/\s*\n\s*/g, '; ');
  console.error(inActions ? `::error::${message}` : `error: ${message}`);
  process.exitCode = 1;
}
