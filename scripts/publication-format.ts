import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';

export interface PublishedFile {
  size: number;
  sha256: string;
}

export interface WorkPublication {
  formatVersion: 1;
  workId: string;
  sourceCommit: string;
  publicPath: string;
  files: Record<string, PublishedFile>;
}

export const publicationManifest = 'work-publication.json';
export const publicationArchive = 'work-publication.zip';

export function fileDigest(contents: Uint8Array): PublishedFile {
  return {size: contents.byteLength, sha256: createHash('sha256').update(contents).digest('hex')};
}

export function assertRelativePath(value: string): void {
  assert.equal(typeof value, 'string');
  assert(!/[\\:\x00-\x1f\x7f]/u.test(value), `Invalid publication path: ${value}`);
  assert(value.split('/').every((part) => part && part !== '.' && part !== '..'),
    `Invalid publication path: ${value}`);
}

export function assertFileDigest(record: PublishedFile): void {
  assert(Number.isSafeInteger(record.size) && record.size >= 0, 'Invalid publication file size.');
  assert.match(record.sha256, /^[0-9a-f]{64}$/u);
}
