// The version picker in the header of every page and, on a release's snapshot, the notice
// under the header that says which version this is.
//
// The latest site is at the site root. Each release keeps a full copy of the site as it was
// (its themes, showcase, demo site and guides) under `v/<version>/`, and `versions.json` at the
// root lists them: scripts/site-versions.mjs writes it and documents its shape. The picker
// is in the page from the start with this build's own version, so it is there with no file
// too (the dev server, a preview of one build); the released versions join it when the file
// has loaded.
import '@empty-tortilla/core/components/empty-tortilla-select.js';
import '@empty-tortilla/core/components/empty-tortilla-link.js';

interface VersionEntry {
  version: string;
  /** Relative to the site root: `''` for the latest site, `v/<version>/` for a snapshot. */
  path: string;
}
interface VersionsFile {
  latest: VersionEntry;
  releases: VersionEntry[];
}
/** One line of the picker: where it leads, and what the select calls it. */
interface Choice {
  value: string;
  label: string;
  base: string;
}

const base = import.meta.env.BASE_URL;
const rootBase = __SITE_ROOT__;
/** A snapshot is built under `v/<version>/` of the root; the latest site is the root itself. */
const snapshot = base !== rootBase;
// The select's value for the latest site. No version is spelled like this, and it is not
// empty: an empty value is the select's "nothing chosen".
const LATEST = 'latest';
const current = snapshot ? __SITE_VERSION__ : LATEST;

const latestLabel = (version: string) => `${version} (latest)`;

/** The same page under another base: the rest of the path, the query and the hash are kept. */
function samePageUnder(target: string): string {
  const { pathname, search, hash } = location;
  const rest = pathname.startsWith(base) ? pathname.slice(base.length) : '';
  return target + rest + search + hash;
}

/** What the picker lists before `versions.json` has loaded, and for good without one. */
function ownChoice(): Choice {
  return snapshot
    ? { value: current, label: __SITE_VERSION__, base }
    : { value: LATEST, label: latestLabel(__SITE_VERSION__), base: rootBase };
}

function choicesFrom(file: VersionsFile): Choice[] {
  const choices: Choice[] = [
    { value: LATEST, label: latestLabel(file.latest.version), base: rootBase },
  ];
  for (const release of file.releases) {
    // The newest release is the first line already. Its snapshot is listed only while it is
    // the page being viewed, so the select has a line for where the reader is.
    if (release.version === file.latest.version && release.version !== current) continue;
    choices.push({ value: release.version, label: release.version, base: rootBase + release.path });
  }
  // A snapshot the file does not list (a preview of one build) still shows as itself.
  if (!choices.some((choice) => choice.value === current)) choices.push(ownChoice());
  return choices;
}

const isEntry = (value: unknown): value is VersionEntry =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as VersionEntry).version === 'string' &&
  typeof (value as VersionEntry).path === 'string';

/**
 * `versions.json`, or nothing: there is no file in development (the dev server answers with
 * the page itself, which is not JSON) and none beside a build that was not assembled for
 * deployment. Neither is an error; the picker keeps this build's version.
 */
async function loadVersions(): Promise<VersionsFile | null> {
  try {
    const response = await fetch(`${rootBase}versions.json`);
    if (!response.ok) return null;
    const file: unknown = await response.json();
    const { latest, releases } = (file ?? {}) as Partial<VersionsFile>;
    if (!isEntry(latest) || !Array.isArray(releases) || !releases.every(isEntry)) return null;
    return { latest, releases };
  } catch {
    return null;
  }
}

// ── The picker: an empty-tortilla-select in the header's links, with the component's own
// list (`native="false"` in the pages): the arrow keys move through it and Enter or a click
// picks, where a native select would pick, and so load a version, at every arrow key. Its
// value is the page being viewed, and choosing another line loads the same page of that
// version.
const picker = document.getElementById('version') as (HTMLElement & { value?: string }) | null;
let choices = [ownChoice()];

function fillPicker() {
  if (!picker) return;
  // The select reads its <option> children, and again whenever they change.
  for (const option of picker.querySelectorAll('option')) option.remove();
  for (const choice of choices) {
    const option = document.createElement('option');
    option.value = choice.value;
    option.textContent = choice.label;
    option.selected = choice.value === current;
    picker.append(option);
  }
  picker.value = current;
}

picker?.addEventListener('emptyTortillaSelectChange', (event) => {
  // The select keeps showing the page being viewed: the pick is refused and the page it names
  // is loaded instead. Coming back (the Back button restores this page as it was) then finds
  // the select on this page's version, not on the one that was picked.
  event.preventDefault();
  const picked = (event as CustomEvent<string>).detail;
  const choice = choices.find(({ value }) => value === picked);
  if (choice && choice.value !== current) location.assign(samePageUnder(choice.base));
});
fillPicker();

loadVersions().then((file) => {
  if (!file) return;
  choices = choicesFrom(file);
  fillPicker();
});

// ── A snapshot says so, under the header: an empty-tortilla-alert (not announced: it is
// part of the page as it loads, not news), with a link to the same page of the latest site.
if (snapshot) {
  void import('@empty-tortilla/core/components/empty-tortilla-alert.js');
  const notice = document.createElement('aside');
  notice.className = 'version-notice';
  notice.setAttribute('aria-label', 'Version notice');
  const alert = document.createElement('empty-tortilla-alert');
  alert.setAttribute('live', 'off');
  alert.setAttribute('outer-class', 'version-alert');
  const text = document.createElement('span');
  text.slot = 'description';
  text.textContent = `You are viewing version ${__SITE_VERSION__}.`;
  const link = document.createElement('empty-tortilla-link') as HTMLElement & { href?: string };
  link.slot = 'actions';
  link.setAttribute('label', 'Go to the latest version');
  // The showcase changes its address as the reader moves between components, with no event
  // to hear. So the link is pointed at the page as it is when the reader reaches for it,
  // which comes before any way of following it (a click, a new tab, a copied address).
  const aim = () => {
    link.href = samePageUnder(rootBase);
  };
  for (const type of ['pointerenter', 'pointerdown', 'focusin']) link.addEventListener(type, aim);
  aim();
  alert.append(text, link);
  notice.append(alert);
  document.querySelector('.top')?.after(notice);
}
