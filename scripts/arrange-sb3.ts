import {createHash} from 'node:crypto';
import {readFile, writeFile} from 'node:fs/promises';

import {cleanUpSb3Archive} from '@kubohiroya/sb3-toolchain';
import type {Sb3BundleResult} from '@kubohiroya/turbowarp-kamishibai-app/builder';

import {loadWorkSb3} from './app-dependency.ts';

/** Arrange every target, then put the script of each document beside its settings. */
export async function sb3Arranger(appRoot: string): Promise<(archive: Uint8Array) => Buffer> {
  const {placeSettingsHatsInSb3} = await loadWorkSb3(appRoot);
  return (archive) => placeSettingsHatsInSb3(cleanUpSb3Archive(archive).archive);
}

/** Keep the legacy App bundle's manifest in sync with its arranged archive. */
export async function arrangeSb3Bundle(bundle: Sb3BundleResult): Promise<Sb3BundleResult> {
  const {sb3, manifest} = bundle.manifest.outputs;
  const filename = bundle.outputPaths[sb3.filename] as string;
  const original = await readFile(filename);
  const arranged = Buffer.from(cleanUpSb3Archive(original).archive);
  if (!original.equals(arranged)) {
    sb3.size = arranged.length;
    sb3.sha256 = createHash('sha256').update(arranged).digest('hex');
    await writeFile(filename, arranged);
    await writeFile(bundle.outputPaths[manifest.filename] as string, `${JSON.stringify(bundle.manifest, null, 2)}\n`);
  }
  return bundle;
}
