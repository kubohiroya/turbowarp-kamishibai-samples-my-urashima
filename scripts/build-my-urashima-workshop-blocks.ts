import {installReturnToTitle} from './install-return-to-title.ts';
import {migrateEditableBlockSource} from './migrate-embedded-yaml.ts';
import {simplifyPublishedDsl4Blocks} from './simplify-published-dsl4-blocks.ts';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {copyFile, readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

import {createDeterministicSb3, importSb3} from '@kubohiroya/sb3-toolchain';
import {strFromU8, strToU8, unzipSync, zipSync} from 'fflate';
import {parse} from 'yaml';

import {
  createMyUrashimaDialogueSource, createMyUrashimaPoseVariant, myUrashimaDialogueFrames, workshopPoseCounts,
  writeMyUrashimaSceneModules,
} from './my-urashima-workshop.ts';
import type {WorkshopPoseCount} from './my-urashima-workshop.ts';
import type {DependencyRecord, ProjectAssetSpecification} from '@kubohiroya/turbowarp-kamishibai-work-tools/story-config';
import type {ScratchProject} from '@kubohiroya/turbowarp-kamishibai-work-tools/scratch-project';
import {verifyStructuredBlockSource} from './verify-structured-block-source.ts';
import {assertSameBytes} from '@kubohiroya/turbowarp-kamishibai-work-tools/same-bytes';
import {arrangeSb3} from './arrange-sb3.ts';
import {layOutStageScripts, stageLayoutPath} from '@kubohiroya/turbowarp-kamishibai-work-tools/stage-layout';

export interface WorkshopBlockRecord extends DependencyRecord {
  poseCount: WorkshopPoseCount;
  sourceSha256: string;
}
const sha256 = (bytes: Uint8Array | string) => createHash('sha256').update(bytes).digest('hex');

/**
 * Keep each document's declarations (assets) in that document's own script.
 *
 * The authoring CLI writes them as separate configuration hats, which the legacy reader collects
 * into the entry. The App helper attaches them to their documents, as the tekona build does.
 */
export async function attachConfigurationDeclarations(sb3Path: string, appRoot: string): Promise<void> {
  const {mergeKamishibaiConfigurationDeclarations} = await import(pathToFileURL(
    path.join(appRoot, 'dist/dsl4/embedded-yaml-include-views.js'),
  ).href);
  const archive = unzipSync(await readFile(sb3Path));
  archive['project.json'] = strToU8(JSON.stringify(
    mergeKamishibaiConfigurationDeclarations(JSON.parse(strFromU8(archive['project.json']!))),
  ));
  await writeFile(sb3Path, zipSync(archive, {mtime: new Date(1980, 0, 1)}));
}

/** Build the bundled image payloads with the same release that authors the blocks. */
export function buildMyUrashimaDialogueBase(cli: string, sourcePath: string, basePath: string, output: string) {
  const result = spawnSync(process.execPath, [
    cli, 'build-dsl4', '--embedded-source-documents', '--base', basePath,
    '--project-root', path.dirname(sourcePath), '--source', path.basename(sourcePath),
    '--output', output, '--control-profile', 'production', '--channel', 'bundled',
    '--replace-existing',
  ], {encoding: 'utf8'});
  if (result.error) throw result.error;
  assert.equal(result.status, 0, result.stdout + result.stderr);
}

/** Prepare complete pose choices while leaving the YAML workshop and its runner unchanged. */
export async function buildMyUrashimaWorkshopBlocks(options: {
  source: string;
  basePath: string;
  storyDirectory: string;
  temporaryDirectory: string;
  princess: ProjectAssetSpecification;
  authoring: {
    cli: string; root: string; authorOptions: readonly string[];
  };
  /** Lay the Stage out in the editor and record it, instead of applying the recorded layout. */
  writeLock: boolean;
}): Promise<{record: WorkshopBlockRecord; bytes: Buffer}[]> {
  const outputs: {record: WorkshopBlockRecord; bytes: Buffer}[] = [];
  for (const poseCount of workshopPoseCounts) {
    const source = createMyUrashimaDialogueSource(createMyUrashimaPoseVariant(options.source, poseCount));
    const prefix = path.join(options.temporaryDirectory, `poses-${poseCount}`);
    // Each variant gets its own directory so its scene documents do not mix with another's.
    const sourcePath = await writeMyUrashimaSceneModules(
      source, prefix + '-story', `my-urashima-${poseCount}-poses.k4.yml`,
    );
    await Promise.all(myUrashimaDialogueFrames.map((name) =>
      copyFile(path.join(options.storyDirectory, name), path.join(path.dirname(sourcePath), name))));
    const poseNames = Array.from({length: poseCount}, (_, i) => `p${i + 1}`);
    const assetsPath = prefix + '-assets.json';
    await writeFile(assetsPath, JSON.stringify({
      formatVersion: 1,
      assets: Object.fromEntries(poseNames.map((name) => [name, {
        ...options.princess,
        file: path.relative(path.dirname(assetsPath), path.resolve(options.storyDirectory, options.princess.file)),
        name,
      }])),
    }));
    const importedBase = prefix + '-base-source';
    await importSb3({inputPath: options.basePath, outputDirectory: importedBase});
    const base = await createDeterministicSb3(importedBase, {
      projectAssetsPath: assetsPath,
      allowedAssetRoots: [path.join(options.storyDirectory, 'assets')],
    });
    const basePath = prefix + '-base.sb3';
    await writeFile(basePath, installReturnToTitle(base.archive));
    const dialogueBase = prefix + '-dialogue.sb3';
    buildMyUrashimaDialogueBase(options.authoring.cli, sourcePath, basePath, dialogueBase);
    const authoredPath = prefix + '-authored.sb3';
    const authored = spawnSync(process.execPath, [
      options.authoring.cli, 'author-block-dsl', ...options.authoring.authorOptions, '--input', sourcePath,
      '--base', dialogueBase, '--output', authoredPath, '--max-source-bytes', '262144',
    ], {cwd: options.authoring.root, encoding: 'utf8'});
    if (authored.error) throw authored.error;
    assert.equal(authored.status, 0, authored.stdout + authored.stderr);
    await attachConfigurationDeclarations(authoredPath, options.authoring.root);
    const imported = prefix + '-source';
    await simplifyPublishedDsl4Blocks(authoredPath, options.authoring.root, options.authoring.authorOptions[options.authoring.authorOptions.indexOf('--block-sections') + 1] === 'true', path.dirname(sourcePath));
    await attachConfigurationDeclarations(authoredPath, options.authoring.root);
    await importSb3({inputPath: authoredPath, outputDirectory: imported});
    const first = await createDeterministicSb3(imported);
    const second = await createDeterministicSb3(imported);
    assertSameBytes(
      Buffer.from(first.archive),
      Buffer.from(second.archive),
      `my-urashima-${poseCount}-poses block source is not reproducible from one directory.`,
    );
    const editableBytes = await migrateEditableBlockSource(first.archive, {
      appRoot: options.authoring.root, entryFile: `my-urashima-${poseCount}-poses.k4.yml`,
    });
    const outputName = `my-urashima-${poseCount}-poses-blocks-4.0.sb3`;
    const bytes = await layOutStageScripts(editableBytes, {
      layoutPath: stageLayoutPath(options.storyDirectory, outputName), writeLock: options.writeLock,
      arrange: arrangeSb3,
    });
    const project = JSON.parse(strFromU8(unzipSync(bytes)['project.json']!)) as ScratchProject;
    verifyStructuredBlockSource(project, source);
    const princess = project.targets.find(({name}) => name === 'Princess');
    assert(princess);
    for (const name of poseNames) assert(princess.costumes.some((costume) => costume.name === name));
    const story = parse(source);
    const steps = story.scenes['welcome-to-dragon-castle'].actions.find(
      (action: Record<string, unknown>) => Object.hasOwn(action, 'Princess.pose'),
    )['Princess.pose'].steps;
    assert.deepEqual(steps.map((step: {pose: string}) => step.pose), [...poseNames, ...poseNames]);
    outputs.push({bytes, record: {
      poseCount,
      path: outputName,
      size: bytes.length,
      sha256: sha256(bytes),
      sourceSha256: sha256(source),
    }});
  }
  return outputs;
}
