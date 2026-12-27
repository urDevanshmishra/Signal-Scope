import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  DISCRETE_IMPULSE_EDUCATION_NOTE,
  REPRESENTATION_LEARNING_CONTENT,
  getRepresentationLearningContent,
} from './discreteTimeLearningContent.ts';
import { REPRESENTATION_MODES } from '../utils/samplingDisplay.ts';

describe('discreteTimeLearningContent', () => {
  it('provides complete learning entries for all three representation modes', () => {
    for (const mode of REPRESENTATION_MODES) {
      const entry = getRepresentationLearningContent(mode);
      assert.equal(entry, REPRESENTATION_LEARNING_CONTENT[mode]);
      assert.equal(entry.mode, mode);
      assert.ok(entry.heading.length > 0);
      assert.ok(entry.equation.length > 0);
      assert.ok(entry.summary.length > 0);
      assert.ok(entry.bullets.length >= 2);
      assert.ok(entry.distinctionNote.length > 0);
      assert.ok(entry.scopeNote.length > 0);
    }
  });

  it('clearly distinguishes continuous time, discrete time, Ts, Fs, and plotting resolution', () => {
    assert.match(REPRESENTATION_LEARNING_CONTENT.continuous.distinctionNote, /plotting resolution/i);
    assert.match(REPRESENTATION_LEARNING_CONTENT.continuous.distinctionNote, /Fs/i);

    assert.match(REPRESENTATION_LEARNING_CONTENT.discrete.equation, /Ts = 1 \/ Fs/);
    assert.match(REPRESENTATION_LEARNING_CONTENT.discrete.equation, /n \/ Fs/);
    assert.match(REPRESENTATION_LEARNING_CONTENT.discrete.distinctionNote, /never connected/i);

    assert.match(REPRESENTATION_LEARNING_CONTENT.compare.summary, /physical time axis/i);
    assert.match(REPRESENTATION_LEARNING_CONTENT.compare.distinctionNote, /plotting resolution/i);
  });

  it('distinguishes the Dirac delta distribution from the discrete unit sample', () => {
    assert.match(DISCRETE_IMPULSE_EDUCATION_NOTE, /Dirac delta/i);
    assert.match(DISCRETE_IMPULSE_EDUCATION_NOTE, /distribution/i);
    assert.match(DISCRETE_IMPULSE_EDUCATION_NOTE, /discrete-time unit sample/i);
    assert.match(DISCRETE_IMPULSE_EDUCATION_NOTE, /δ\[n − n₀\]/);
  });

  it('keeps Nyquist analysis and aliasing detection explicitly deferred to a later module', () => {
    assert.match(REPRESENTATION_LEARNING_CONTENT.discrete.scopeNote, /later module/i);
    assert.match(REPRESENTATION_LEARNING_CONTENT.compare.scopeNote, /later module/i);
  });
});
