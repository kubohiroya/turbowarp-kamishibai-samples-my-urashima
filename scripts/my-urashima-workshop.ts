import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import path from 'node:path';

import {parse, stringify} from 'yaml';

import type {Dsl4Story} from '@kubohiroya/turbowarp-kamishibai-work-tools/dsl4-story';

export const workshopPoseCounts = [2, 3, 4] as const;
export type WorkshopPoseCount = (typeof workshopPoseCounts)[number];
export const myUrashimaDialogueFrames = ['next-a.svg', 'next-b.svg'] as const;

/** Add image-backed cues to the bundled editions derived from the single-file workshop source. */
export function createMyUrashimaDialogueSource(source: string): string {
  const story = parse(source) as Dsl4Story;
  assert(story.assets && story.scenes);
  const frames = ['DialogueNextA', 'DialogueNextB'];
  for (const [index, id] of frames.entries()) {
    story.assets[id] = {kind: 'image', file: myUrashimaDialogueFrames[index]};
  }
  story.bubbleStyles = {
    ...story.bubbleStyles,
    Dialogue: {
      textStyle: 'default',
      visualStyle: 'NORMAL',
      textLocale: 'ja',
      reveal: {unit: 'CHARACTER', layout: 'RESERVED', intervalSeconds: 0.035},
      continueIndicator: {frames, frameIntervalSeconds: 0.24},
    },
    Thought: {styles: ['Dialogue'], visualStyle: 'THINKING'},
  };
  function apply(value: unknown) {
    if (!value || typeof value !== 'object') return;
    for (const [key, child] of Object.entries(value)) {
      if (child && typeof child === 'object' && /\.(?:say|think)$/u.test(key)) {
        const speech = child as {text?: unknown; styles?: string[]; waitFor?: string};
        if (speech.text) {
          speech.styles = [key.endsWith('.think') ? 'Thought' : 'Dialogue'];
          speech.waitFor = 'advance';
        }
      } else {
        apply(child);
      }
    }
  }
  apply(story.scenes);
  return stringify(story, {lineWidth: 0});
}

/** Asset documents of the block editions, one per kind, in a fixed order. */
const assetModuleNames: Record<string, string> = {
  backdrop: 'backdrops',
  costume: 'costumes',
  image: 'images',
  sound: 'sounds',
  recognitionModel: 'recognition-models',
};

/**
 * Write a block-build source as an entry document that includes one document per asset kind
 * and one document per scene.
 *
 * The workshop keeps one YAML file for participants, but the block editions get short Stage
 * scripts (about 50 blocks at most) instead of a single script holding the whole story. Scene keys
 * and asset ids are kept as they are; only the module filenames are derived from them.
 */
export async function writeMyUrashimaSceneModules(
  source: string,
  directory: string,
  entryFile: string,
): Promise<string> {
  const {scenes, include, ...definitions} = parse(source) as Dsl4Story & {include?: unknown};
  assert(scenes && Object.keys(scenes).length > 0, 'The block source needs scenes.');
  assert.equal(include, undefined, 'The block source must be the composed single-file story.');
  const assetGroups = new Map<string, Record<string, unknown>>();
  for (const [id, asset] of Object.entries(definitions.assets ?? {})) {
    const kind = typeof asset === 'string' ? asset.split(':', 1)[0]! : (asset as {kind: string}).kind;
    const name = assetModuleNames[kind];
    assert(name, `Unknown asset kind ${kind} for ${id}.`);
    const filename = `assets-${name}.k4.yml`;
    if (!assetGroups.has(filename)) assetGroups.set(filename, {});
    assetGroups.get(filename)![id] = asset;
  }
  delete definitions.assets;
  const modules = [
    ...Object.values(assetModuleNames)
      .map((name) => `assets-${name}.k4.yml`)
      .filter((filename) => assetGroups.has(filename))
      .map((filename) => [filename, {assets: assetGroups.get(filename)!}] as const),
    ...Object.entries(scenes).map(([scene, actions]) => {
      const slug = scene.toLowerCase().replace(/\s+/gu, '-');
      assert.match(slug, /^[a-z0-9][a-z0-9-]*$/u, `Unsafe scene module name for ${scene}.`);
      return [`scene-${slug}.k4.yml`, {scenes: {[scene]: actions}}] as const;
    }),
  ];
  const filenames = modules.map(([filename]) => filename);
  assert.equal(new Set(filenames).size, filenames.length, 'Module names must be unique.');
  assert(!filenames.includes(entryFile), 'A module must not replace the entry document.');
  await mkdir(directory, {recursive: true});
  await Promise.all([
    writeFile(
      path.join(directory, entryFile),
      stringify({...definitions, include: filenames}, {lineWidth: 0}),
    ),
    ...modules.map(([filename, module]) =>
      writeFile(path.join(directory, filename), stringify(module, {lineWidth: 0}))),
  ]);
  return path.join(directory, entryFile);
}

/** Enable one existing workshop choice without introducing a second script template. */
export function createMyUrashimaPoseVariant(source: string, poseCount: WorkshopPoseCount): string {
  assert(workshopPoseCounts.includes(poseCount), 'The workshop supports 2, 3, or 4 poses.');
  const candidates = source.match(/^#      - Princess\.pose:.*$/gmu) ?? [];
  assert.equal(candidates.length, 3, 'Exactly three workshop pose candidates are required.');
  const lines = [
    ...Array.from({length: poseCount}, (_, i) => `#  p${i + 1}: costume:Princess`),
    candidates[poseCount - 2]!,
  ];
  let variant = source;
  for (const line of lines) {
    const parts = variant.split(line);
    assert.equal(parts.length, 2, `Workshop candidate must occur exactly once: ${line}`);
    variant = parts[0] + line.slice(1) + parts[1];
  }
  assert.equal((variant.match(/^  p[1-4]: costume:Princess$/gmu) ?? []).length, poseCount);
  assert.equal((variant.match(/^      - Princess\.pose:/gmu) ?? []).length, 1);
  return variant;
}
