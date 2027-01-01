import publication from '../site/publication.json' with {type: 'json'};
import assert from 'node:assert/strict';
import {copyFile, cp, mkdir, readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';

import {projectRoot, vendoredExtensionsDirectory} from './app-dependency.ts';
import {buildMyUrashima} from './build-my-urashima.ts';
import {buildMyUrashimaDsl4} from './build-my-urashima-dsl4.ts';
import {buildPackagedWeb, type PackagedWebResult} from '@kubohiroya/turbowarp-kamishibai-work-tools/build-packaged-web';
import {readDsl4StoryConfig} from '@kubohiroya/turbowarp-kamishibai-work-tools/story-config';

const sourceDirectory = path.join(projectRoot, 'stories/my-urashima');
const outputDirectory = path.join(projectRoot, 'dist/stories/my-urashima');
const config = await readDsl4StoryConfig(sourceDirectory);
const webLock = JSON.parse(await readFile(path.join(sourceDirectory, config.webArtifactsLock), 'utf8')) as PackagedWebResult;
await mkdir(outputDirectory, {recursive: true});
await buildMyUrashima(outputDirectory);
const build = await buildMyUrashimaDsl4({
  publishedOutputPath: path.join(outputDirectory, config.output),
  verifyCommittedOutput: false,
});
const web = await buildPackagedWeb({
  vendoredExtensionsDirectory,
  inputSb3Path: build.outputPath,
  outputSampleDirectory: outputDirectory,
  rawWebConfig: config.web,
  expectedInput: webLock.input,
  expectedOutput: webLock.output,
});
assert.deepEqual(web, webLock);

for (const file of [
  'README.md', 'card-scenes.gif', 'artifacts.lock.json', 'project-assets.yml',
  'project-assets-dsl4.yml', 'sample.config.json', config.source, config.artifactsLock, config.webArtifactsLock,
]) {
  await copyFile(path.join(sourceDirectory, file), path.join(outputDirectory, file));
}
for (const directory of ['assets', 'card-scenes']) {
  await cp(path.join(sourceDirectory, directory), path.join(outputDirectory, directory), {recursive: true});
}
await writeFile(path.join(outputDirectory, 'dsl4-manifest.json'), `${JSON.stringify({
  ...build.artifactLock,
  sample: 'my-urashima',
  publicUrl: publication.publicUrl,
  web,
}, null, 2)}\n`);
process.stdout.write(`Verified my-urashima publications for ${build.artifactLock.runtime.version}.\n`);
