// The one reader of CHANGELOG.md. release.mjs takes a version's notes from it for the Forgejo Release; the site's build
// takes from it the landing page's dated "What's new" line and each component page's "Recent changes"
//, both through apps/site/changelog-modules.ts, and the New and Updated labels on the component index, the
// component side list and each release on /changelog/ (recentLabel and releaseLabels). A second parser of the same file would drift from this one,
// so anything else that reads the changelog's releases comes here. The changelog page itself is the markdown rendered by
// the docs build (apps/site/src/docs/build.ts), which also gives every heading the id both of those link to.
//
// The shape it reads: "## <version> (<YYYY-MM-DD>)" for each release, newest first, under an optional "## Unreleased";
// under each, bullets ("- ", continued by indented lines), each change led by its bold text.

const DATED = /^## (\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?) \((\d{4}-\d{2}-\d{2})\)\s*$/;

/** The text under "## <version>" in CHANGELOG.md, up to the next "## " heading, trimmed; null when there is none. */
export function changelogSection(text, version) {
  const lines = text.split('\n');
  const heading = new RegExp(`^## ${version.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\s|$)`);
  const start = lines.findIndex((line) => heading.test(line));
  if (start === -1) return null;
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => line.startsWith('## '));
  return (end === -1 ? rest : rest.slice(0, end)).join('\n').trim();
}

/**
 * The newest release: the first "## <version> (<date>)" heading (Unreleased and undated headings are skipped), with its
 * heading text as written and its notes from changelogSection; null when the changelog names no dated release.
 */
export function latestRelease(text) {
  for (const line of text.split('\n')) {
    const m = DATED.exec(line);
    if (!m) continue;
    const [, version, date] = m;
    return { version, date, heading: line.slice(3).trim(), notes: changelogSection(text, version) ?? '' };
  }
  return null;
}

/**
 * Every release as written, newest first ("## Unreleased" included): its heading text, its version (the heading's first
 * word) and the bold lead of each bullet under it (null for a bullet with none), wrapped lines joined.
 */
export function changelogReleases(text) {
  const releases = [];
  let bullet = null;
  const flush = () => {
    const current = releases.at(-1);
    if (bullet !== null && current) current.bullets.push({ lead: /^\*\*(.+?)\*\*/.exec(bullet)?.[1] ?? null });
    bullet = null;
  };
  for (const line of text.split('\n')) {
    if (line.startsWith('## ')) {
      flush();
      const heading = line.slice(3).trim();
      releases.push({ heading, version: heading.split(' ')[0] ?? heading, bullets: [] });
    } else if (line.startsWith('- ')) {
      flush();
      bullet = line.slice(2).trim();
    } else if (bullet !== null && /^\s+\S/.test(line)) {
      bullet += ` ${line.trim()}`;
    } else {
      flush();
    }
  }
  flush();
  return releases;
}

/** A lead shown without its bullet's text: it loses the colon or comma that led into that text. */
export const leadAlone = (lead) => lead.replace(/[\s:,;]+$/, '');

/** A bold lead that starts with the name as a whole word ("Tag" leads "Tag: a pill", never "TagGroup" or "`Tag`"). */
const ledBy = (lead, name) => lead.startsWith(name) && !/[A-Za-z0-9]/.test(lead.charAt(name.length));

/**
 * The releases with a bullet led by this component's name, newest first, with those leads; empty when there is none. A
 * lead that ends on the colon before its bullet's text loses the colon: shown alone, nothing follows it.
 */
export function changesFor(releases, name) {
  return releases
    .map((r) => ({ heading: r.heading, version: r.version, leads: r.bullets.flatMap((b) => (b.lead !== null && ledBy(b.lead, name) ? [leadAlone(b.lead)] : [])) }))
    .filter((r) => r.leads.length > 0);
}

/** The releases whose heading is "<version> (<YYYY-MM-DD>)", newest first: Unreleased and undated headings left out. */
export function datedReleases(releases) {
  return releases.filter((r) => DATED.test(`## ${r.heading}`));
}

/** "0.10.1" -> "0.10": the minor line a version belongs to (semver items 4 and 7: the minor is the feature step). */
const minorLine = (version) => version.split('.').slice(0, 2).join('.');

/**
 * The window the New and Updated labels look at: every dated release in the newest released minor line that touched one
 * of these components, newest first ("Unreleased" and undated headings left out). A line that touched none (1.0.0 changed
 * no component) is passed over, or the component index would promise labels and show none. Its line ("0.10.x") and its
 * releases; the newest line when none touched any; null when no release is dated.
 */
export function recentWindow(releases, entries) {
  const dated = datedReleases(releases);
  const windows = [...new Set(dated.map((r) => minorLine(r.version)))]
    .map((line) => ({ line: `${line}.x`, releases: dated.filter((r) => minorLine(r.version) === line) }));
  return windows.find((w) => entries.some((e) => labelOver(w.releases, e) !== null)) ?? windows[0] ?? null;
}

/** New when the entry was added in one of these releases, else Updated when one has a bullet led by its name, else null. */
function labelOver(releases, entry) {
  if (releases.some((r) => r.version === entry.addedIn)) return 'new';
  return releases.some((r) => r.bullets.some((b) => b.lead !== null && ledBy(b.lead, entry.name))) ? 'updated' : null;
}

/**
 * A component's label on the component index and the side list: 'new' when its index.json addedIn is a release in the
 * recent window, else 'updated' when a release there has a bullet led by its name (the changesFor rule), else null.
 */
export function recentLabel(window, entry) {
  return window ? labelOver(window.releases, entry) : null;
}

/**
 * What one release touched, as its summary on /changelog/ lists it: each component with its label over that release
 * alone (New wins over Updated), New first, then by name. Empty when it touched none, or names no such release.
 */
export function releaseLabels(releases, version, entries) {
  const release = releases.find((r) => r.version === version);
  if (!release) return [];
  const rank = (label) => (label === 'new' ? 0 : 1);
  return entries
    .flatMap((entry) => {
      const label = labelOver([release], entry);
      return label ? [{ name: entry.name, label }] : [];
    })
    .sort((a, b) => rank(a.label) - rank(b.label) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}
