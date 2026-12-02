import assert from 'node:assert/strict';
import {cp, mkdir, readFile, rm, stat, writeFile} from 'node:fs/promises';
import path from 'node:path';

import {retainPreviousPages} from './retain-pages.ts';
import {projectRoot, readAppRelease} from './app-dependency.ts';
import {renderEditorButton} from './editor-button.ts';

const publication = JSON.parse(await readFile(path.join(projectRoot, 'site/publication.json'), 'utf8')) as {
  title: string;
  story: string;
  edition: string;
  publicUrl: string;
  samplesSourceCommit: string;
  workSourceCommit: string;
};
const pages = path.join(projectRoot, 'dist/pages');
const output = path.join(pages, publication.edition);
const built = path.join(projectRoot, 'dist/stories', publication.story);
const app = await readAppRelease();
const html = (await readFile(path.join(projectRoot, 'site/index.html'), 'utf8'))
  .replace('{{appVersion}}', app.version)
  .replaceAll(/<!-- edit:([a-z0-9.-]+\.sb3) -->/gu, (_placeholder, filename: string) =>
    renderEditorButton(new URL(filename, publication.publicUrl).href));
assert.match(publication.samplesSourceCommit, /^[a-f0-9]{40}$/u);
assert.match(publication.workSourceCommit, /^[a-f0-9]{40}$/u);
assert.equal(
  publication.edition,
  'editions/app-' + app.version + '-' + publication.workSourceCommit.slice(0, 7),
);

await rm(pages, {recursive: true, force: true});
await mkdir(path.dirname(output), {recursive: true});
await cp(built, output, {recursive: true});
for (const match of html.matchAll(/href="([a-z0-9./-]+)"/gu)) {
  const target = match[1]!;
  assert((await stat(path.join(output, target.endsWith('/') ? target + 'index.html' : target))).isFile(),
    `Missing published link target: ${target}`);
}
await cp(path.join(projectRoot, 'LICENSE'), path.join(output, 'LICENSE'));
await cp(path.join(projectRoot, 'site/publication.json'), path.join(output, 'publication.json'));
await writeFile(path.join(output, 'index.html'), html);
await writeFile(path.join(pages, '.nojekyll'), '');
await writeFile(path.join(pages, 'index.html'),
  `<!doctype html><html lang="ja"><meta charset="utf-8"><title>${publication.title}</title>\n` +
  `<h1>${publication.title}</h1><p><a href="${publication.edition}/">作品の公開ページを開く</a></p></html>\n`);

await retainPreviousPages(projectRoot, pages);
