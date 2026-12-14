import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AmbientWeddingAudio } from './ambientAudio';

describe('AmbientWeddingAudio (linked-only playback)', () => {
  it('stays completely silent and never plays a default melody when no URL is configured', async () => {
    const engine = new AmbientWeddingAudio();
    assert.equal(engine.hasAudioSource(), false);
    assert.equal(engine.isPlaying(), false);

    const started = await engine.play();
    assert.equal(started, false);
    assert.equal(engine.isPlaying(), false);

    engine.setCustomAudioSource('   ');
    assert.equal(engine.hasAudioSource(), false);
    assert.equal(await engine.play(), false);

    engine.dispose();
  });
});
