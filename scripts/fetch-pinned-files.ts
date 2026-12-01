import assert from 'node:assert/strict';
import {mkdir, readFile, rename, rm, writeFile} from 'node:fs/promises';
import path from 'node:path';

import {assertFileDigest, assertRelativePath, fileDigest, type PublishedFile} from './publication-format.ts';

export interface PinnedInput extends PublishedFile {
  path: string;
  url: string;
}

export async function fetchPinnedFiles(root: string, files: PinnedInput[]): Promise<void> {
  await Promise.all(files.map(async (record) => {
    assertRelativePath(record.path);
    assertFileDigest({size: record.size, sha256: record.sha256});
    assert.equal(new URL(record.url).protocol, 'https:');
    const filename = path.join(root, record.path);
    const expected = {size: record.size, sha256: record.sha256};
    const existing = await readFile(filename).catch((error: NodeJS.ErrnoException) => {
      if (error.code !== 'ENOENT') throw error;
      return undefined;
    });
    if (existing) {
      assert.deepEqual(fileDigest(existing), expected, `${record.path} differs from its pin.`);
      return;
    }
    const response = await fetch(record.url, {signal: AbortSignal.timeout(120_000)});
    assert(response.ok, `Cannot fetch ${record.path}: HTTP ${response.status}.`);
    const bytes = new Uint8Array(await response.arrayBuffer());
    assert.deepEqual(fileDigest(bytes), expected, `Downloaded ${record.path} differs from its pin.`);
    const staging = `${filename}.tmp-${process.pid}`;
    await mkdir(path.dirname(filename), {recursive: true});
    try {
      await writeFile(staging, bytes);
      await rename(staging, filename);
    } finally {
      await rm(staging, {force: true});
    }
  }));
}
