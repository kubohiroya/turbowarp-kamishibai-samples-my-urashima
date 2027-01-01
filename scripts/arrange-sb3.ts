import {createHash} from 'node:crypto';
import {readFile, writeFile} from 'node:fs/promises';

import {strict as assert} from 'node:assert';

import {strFromU8, strToU8, unzipSync, zipSync} from 'fflate';

import {cleanUpSb3Archive} from '@kubohiroya/sb3-toolchain';
import type {Sb3BundleResult} from '@kubohiroya/turbowarp-kamishibai-app/builder';

import {estimateSize, placeSettingsHats} from './settings-hat-layout.ts';
import type {ScratchProject} from '@kubohiroya/turbowarp-kamishibai-work-tools/scratch-project';

// The same fixed timestamp as the SB3 toolchain's deterministic archives (local 1980-01-01).
const fixedZipTimestamp = new Date(1980, 0, 1, 0, 0, 0, 0);

/** Arrange scripts on the Stage and every sprite before the archive is distributed. */
export function arrangeSb3(archive: Uint8Array): Buffer {
  const arranged = cleanUpSb3Archive(archive).archive;
  const entries = unzipSync(arranged);
  const project = JSON.parse(strFromU8(entries['project.json']!)) as ScratchProject;
  const stage = project.targets.find((target) => target.isStage);
  assert(stage, 'The SB3 must have a Stage.');
  const {blocks} = stage;
  const places = placeSettingsHats(
    blocks,
    (id) => estimateSize(blocks, id),
    (id) => ({x: Number(blocks[id]!.x), y: Number(blocks[id]!.y)}),
  );
  if (!places) return Buffer.from(arranged);
  assert.equal(Object.keys(stage.comments ?? {}).length, 0, 'Moving Stage comments with their scripts is not supported.');
  for (const [id, point] of Object.entries(places)) Object.assign(blocks[id]!, point);
  entries['project.json'] = strToU8(`${JSON.stringify(project)}\n`);
  return Buffer.from(zipSync(entries, {level: 6, mtime: fixedZipTimestamp}));
}

/** Keep the legacy App bundle's manifest in sync with its arranged archive. */
export async function arrangeSb3Bundle(bundle: Sb3BundleResult): Promise<Sb3BundleResult> {
  const {sb3, manifest} = bundle.manifest.outputs;
  const filename = bundle.outputPaths[sb3.filename] as string;
  const original = await readFile(filename);
  const arranged = arrangeSb3(original);
  if (!original.equals(arranged)) {
    sb3.size = arranged.length;
    sb3.sha256 = createHash('sha256').update(arranged).digest('hex');
    await writeFile(filename, arranged);
    await writeFile(bundle.outputPaths[manifest.filename] as string, `${JSON.stringify(bundle.manifest, null, 2)}\n`);
  }
  return bundle;
}
