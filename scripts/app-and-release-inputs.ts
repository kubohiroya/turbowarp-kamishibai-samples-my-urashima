import {readFile} from 'node:fs/promises';
import path from 'node:path';

import {appBaseRelativePath, projectRoot, readAppRelease} from './app-dependency.ts';
import {fetchPinnedFiles, type PinnedInput} from '@kubohiroya/turbowarp-kamishibai-work-tools/fetch-pinned-files';

export async function fetchAppAndReleaseInputs(): Promise<void> {
  const [{files}, app] = await Promise.all([
    readFile(path.join(projectRoot, 'sb3-assets.json'), 'utf8')
      .then((data) => JSON.parse(data) as {files: PinnedInput[]}),
    readAppRelease(),
  ]);
  await fetchPinnedFiles(projectRoot, [...files, {
    path: appBaseRelativePath(app.version),
    url: app.artifact.url,
    size: app.artifact.size,
    sha256: app.artifact.sha256,
  }]);
  process.stdout.write(`Verified ${files.length + 1} pinned release inputs.\n`);
}
