import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AI_PROGRESS_STEP_INTERVAL_MS,
  CV_EXPERIENCE_PROGRESS_STEPS,
  CV_REVIEW_PROGRESS_STEPS,
  CV_SUMMARY_PROGRESS_STEPS,
  getNextAiStepIndex,
} from '../src/lib/aiProgressSteps.ts';

test('AI progress configurations define 5 steps at 2-second interval and loop cleanly', () => {
  assert.equal(AI_PROGRESS_STEP_INTERVAL_MS, 2000);
  assert.equal(CV_REVIEW_PROGRESS_STEPS.length, 5);
  assert.equal(CV_SUMMARY_PROGRESS_STEPS.length, 5);
  assert.equal(CV_EXPERIENCE_PROGRESS_STEPS.length, 5);

  let idx = 0;
  const visited: number[] = [idx];
  for (let i = 0; i < 6; i += 1) {
    idx = getNextAiStepIndex(idx, 5);
    visited.push(idx);
  }
  assert.deepEqual(visited, [0, 1, 2, 3, 4, 0, 1]);
});
