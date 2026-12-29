// npm packs each file with the permissions it has on disk, and they depend on the machine's umask: the same files gave the
// two registries archives with different checksums (0600 on one, 0644 on the other). Both publish scripts set them first.
import { chmodSync, lstatSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/** What npm packs whatever `files` says (docs.npmjs.com/cli/v10/configuring-npm/package-json#files). */
const ALWAYS = /^(?:package\.json|readme(?:\..*)?|licen[cs]e(?:\..*)?)$/i;

/** Gives every file the package ships 0644, or 0755 when its owner may run it. `files` is package.json's list of files and folders. */
export function setPackModes(root, files) {
  const visit = (path) => {
    const stat = lstatSync(path, { throwIfNoEntry: false });
    if (stat?.isDirectory()) readdirSync(path).forEach((name) => visit(join(path, name)));
    else if (stat?.isFile()) chmodSync(path, stat.mode & 0o100 ? 0o755 : 0o644);
  };
  const wild = files.filter((entry) => /[*!?[{]/.test(entry));
  if (wild.length > 0) throw new Error(`package.json files: ${wild.join(', ')}: name files and folders, no patterns`);
  for (const top of [...readdirSync(root).filter((name) => ALWAYS.test(name)), ...files]) visit(join(root, top));
}
