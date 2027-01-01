import {publishLoaderProjects} from './publish-loader-projects.ts';
import assert from 'node:assert/strict';
import {cp, mkdir, readFile, rm, stat, writeFile} from 'node:fs/promises';
import path from 'node:path';

import {publishEditionPages, renderEditionHistory} from '@kubohiroya/turbowarp-kamishibai-work-tools/edition-pages';
import {publishLatestPages} from '@kubohiroya/turbowarp-kamishibai-work-tools/latest-pages';
import {readPreviousEditions} from '@kubohiroya/turbowarp-kamishibai-work-tools/previous-pages';
import {retainPreviousPages} from '@kubohiroya/turbowarp-kamishibai-work-tools/retain-pages';
import {readThumbnailGallery} from '@kubohiroya/turbowarp-kamishibai-work-tools/thumbnail-gallery';
import {projectRoot, readAppRelease, work} from './app-dependency.ts';
import {renderEditorButton} from '@kubohiroya/turbowarp-kamishibai-work-tools/editor-button';

const publication = JSON.parse(await readFile(path.join(projectRoot, 'site/publication.json'), 'utf8')) as {
  title: string;
  story: string;
  edition: string;
  publicUrl: string;
  samplesSourceCommit: string;
  workSourceCommit: string;
};
const previousEditions = await readPreviousEditions(work);
const thumbnails = await readThumbnailGallery(projectRoot);
const pages = path.join(projectRoot, 'dist/pages');
const output = path.join(pages, publication.edition);
const built = path.join(projectRoot, 'dist/stories', publication.story);
const app = await readAppRelease();
async function renderPage(filename: string): Promise<string> {
  return (await readFile(path.join(projectRoot, 'site', filename), 'utf8'))
    .replaceAll('{{appVersion}}', app.version)
    .replaceAll('{{edition}}', publication.edition)
    .replaceAll('{{thumbnailPath}}', thumbnails.href)
    .replaceAll('{{editionPath}}', path.posix.basename(publication.edition) + '/')
    .replaceAll('{{previousEditions}}', renderEditionHistory(previousEditions))
    .replaceAll(/<!-- edit:([a-z0-9.-]+\.sb3) -->/gu, (_placeholder, project: string) =>
      renderEditorButton(new URL(project, publication.publicUrl).href));
}

const [html, details] = await Promise.all([renderPage('index.html'), renderPage('details.html')]);
assert.match(publication.samplesSourceCommit, /^[a-f0-9]{40}$/u);
assert.match(publication.workSourceCommit, /^[a-f0-9]{40}$/u);
assert.equal(
  publication.edition,
  'editions/app-' + app.version + '-' + publication.workSourceCommit.slice(0, 7),
);

await rm(pages, {recursive: true, force: true});
await cp(path.join(projectRoot, 'site/thumbnail-history'), path.join(pages, 'media'), {recursive: true});
await thumbnails.publish(pages);
await mkdir(path.dirname(output), {recursive: true});
await cp(built, output, {recursive: true});
await cp(path.join(projectRoot, 'LICENSE'), path.join(output, 'LICENSE'));
await cp(path.join(projectRoot, 'site/publication.json'), path.join(output, 'publication.json'));
await writeFile(path.join(output, 'index.html'), html);
await retainPreviousPages(work, pages);
await publishEditionPages(pages, publication, previousEditions, 'web-4.0/index.html');
for (const [page, directory] of [[html, output], [details, pages]] as const) {
  for (const match of page.matchAll(/(?:href|src|srcset)="([a-z0-9./-]+)"/giu)) {
    const target = match[1]!;
    assert((await stat(path.join(directory, target.endsWith('/') ? target + 'index.html' : target))).isFile(),
      `Missing published link target: ${target}`);
  }
}
await writeFile(path.join(pages, '.nojekyll'), '');
await writeFile(path.join(pages, 'index.html'), details);

await publishLatestPages(pages, publication.edition, ['my-urashima-4.0.sb3'], 'my-urashimaの作品ページを開く', {galleryPath: thumbnails.href});

await publishLoaderProjects(pages, publication.publicUrl, (await readAppRelease()).version, ['dsl4-artifacts.lock.json', 'artifacts.lock.json']);
