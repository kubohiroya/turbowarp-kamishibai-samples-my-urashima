import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdir, readdir, readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {strToU8, zipSync} from 'fflate';

import {
  assertRelativePath, fileDigest, publicationArchive, publicationManifest, type WorkPublication,
} from './publication-format.ts';

const [workId, publicPath, from, to] = process.argv.slice(2);
assert(workId && publicPath && from && to, 'Usage: pack-work-publication.ts <workId> <publicPath> <input directory> <output directory>');
assert.match(workId, /^[a-z0-9]+(?:-[a-z0-9]+)*$/u);
assertRelativePath(publicPath);

const sourceDirectory = path.resolve(from);
const outputDirectory = path.resolve(to);
const files: Record<string, Uint8Array> = Object.create(null);
const publication: WorkPublication = {
  formatVersion: 1,
  workId,
  publicPath,
  sourceCommit: execFileSync('git', ['rev-parse', 'HEAD'], {encoding: 'utf8'}).trim(),
  files: Object.create(null),
};
const sortedFiles = (await readdir(sourceDirectory, {recursive: true, withFileTypes: true}))
  .filter((entry) => !entry.isDirectory())
  .map((entry) => {
    assert(entry.isFile(), `Publication inputs must be regular files: ${entry.name}`);
    return path.relative(sourceDirectory, path.join(entry.parentPath, entry.name)).split(path.sep).join('/');
  }).sort();
assert(sortedFiles.length > 0, 'Publication must contain at least one file.');
for (const filename of sortedFiles) {
  assertRelativePath(filename);
  assert.notEqual(filename, publicationManifest);
  const bytes = await readFile(path.join(sourceDirectory, filename));
  files[filename] = bytes;
  publication.files[filename] = fileDigest(bytes);
}
files[publicationManifest] = strToU8(`${JSON.stringify(publication, null, 2)}\n`);
const archive = zipSync(files, {mtime: new Date(Date.UTC(1980, 0, 2)), level: 6});
await mkdir(outputDirectory, {recursive: true});
await writeFile(path.join(outputDirectory, publicationArchive), archive);
process.stdout.write(`${JSON.stringify({sourceCommit: publication.sourceCommit, bundle: fileDigest(archive)})}\n`);
