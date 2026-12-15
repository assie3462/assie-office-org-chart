import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildVideoScenePrompt,
  clampDurationSeconds,
  validateVideoGenerationInput,
  VIDEO_PRESETS,
} from './videoPrompt';

test('clampDurationSeconds clamps values between 3 and 15 seconds', () => {
  assert.equal(clampDurationSeconds(1), 3);
  assert.equal(clampDurationSeconds(8.4), 8);
  assert.equal(clampDurationSeconds(22), 15);
  assert.equal(clampDurationSeconds(Number.NaN), 10);
});

test('validateVideoGenerationInput rejects empty and too-short text', () => {
  const empty = validateVideoGenerationInput({
    sourceText: '   ',
    sourceKind: 'blog',
    aspectRatio: '16:9',
    durationSec: 10,
    resolution: '720p',
  });
  assert.equal(empty.valid, false);
  assert.ok(empty.error);

  const short = validateVideoGenerationInput({
    sourceText: '短い文章',
    sourceKind: 'script',
    aspectRatio: '9:16',
    durationSec: 5,
    resolution: '720p',
  });
  assert.equal(short.valid, false);
});

test('validateVideoGenerationInput normalizes valid duration and trims text', () => {
  const res = validateVideoGenerationInput({
    sourceText: `  ${VIDEO_PRESETS[0].sourceText}  `,
    sourceKind: 'product',
    aspectRatio: '16:9',
    durationSec: 12,
    resolution: '720p',
  });
  assert.equal(res.valid, true);
  assert.equal(res.normalizedDuration, '12s');
  assert.equal(res.cleanedText, VIDEO_PRESETS[0].sourceText);
});

test('buildVideoScenePrompt includes framing, style, and source content', () => {
  const prompt = buildVideoScenePrompt({
    sourceText: '福岡の福祉事業所向けWeb制作案内です。',
    sourceKind: 'product',
    aspectRatio: '9:16',
    durationSec: 8,
    resolution: '720p',
    visualStyle: '温かみのある自然光',
  });
  assert.match(prompt, /9:16/);
  assert.match(prompt, /温かみのある自然光/);
  assert.match(prompt, /福岡の福祉事業所向けWeb制作案内です。/);
});
