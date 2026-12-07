import assert from 'node:assert/strict';
import test from 'node:test';
import {
  classifyIq,
  createInitialEstimate,
  difficultyToTier,
  estimateAbilityEAP,
  irtProbability,
  normalCdf,
  selectNextTargetDifficulty,
  thetaToIq,
  thetaToPercentile,
} from './psychometrics';

test('normalCdf matches known standard normal reference points', () => {
  assert.equal(normalCdf(0), 0.5);
  assert.ok(Math.abs(normalCdf(1) - 0.8413447) < 0.0005);
  assert.ok(Math.abs(normalCdf(-1) - 0.1586553) < 0.0005);
  assert.ok(Math.abs(normalCdf(2) - 0.9772499) < 0.0005);
});

test('every user starts at 50th percentile (IQ 100, theta 0.0, target b = 0.0)', () => {
  const init = createInitialEstimate();
  assert.equal(init.theta, 0);
  assert.equal(init.iq, 100);
  assert.equal(init.percentile, 50.0);

  const emptyEap = estimateAbilityEAP([]);
  assert.equal(emptyEap.theta, 0);
  assert.equal(emptyEap.iq, 100);
  assert.equal(emptyEap.percentile, 50.0);

  const firstDifficulty = selectNextTargetDifficulty(0, []);
  assert.equal(firstDifficulty, 0.0);
  assert.equal(difficultyToTier(firstDifficulty), 5);
});

test('EAP moves monotonically upward on correct answers and downward on incorrect answers', () => {
  const after1Correct = estimateAbilityEAP([{ a: 1.5, b: 0.0, c: 0.125, isCorrect: true }]);
  assert.ok(after1Correct.theta > 0, 'theta should rise after correct answer');
  assert.ok(after1Correct.iq > 100, 'IQ should rise above 100');
  assert.ok(after1Correct.percentile > 50, 'percentile should rise above 50th');

  const after1Wrong = estimateAbilityEAP([{ a: 1.5, b: 0.0, c: 0.125, isCorrect: false }]);
  assert.ok(after1Wrong.theta < 0, 'theta should fall after wrong answer');
  assert.ok(after1Wrong.iq < 100, 'IQ should fall below 100');
  assert.ok(after1Wrong.percentile < 50, 'percentile should fall below 50th');
});

test('adaptive staircase converges and posterior SE decreases as items accumulate', () => {
  const responses: { a: number; b: number; c: number; isCorrect: boolean }[] = [];
  const trials: { isCorrect: boolean; difficulty: number }[] = [];
  let est = createInitialEstimate();
  const initialSe = est.se;

  // Simulate a high-ability examinee answering 12 items correctly
  for (let i = 0; i < 12; i++) {
    const b = selectNextTargetDifficulty(est.theta, trials);
    responses.push({ a: 1.6, b, c: 0.125, isCorrect: true });
    trials.push({ isCorrect: true, difficulty: b });
    est = estimateAbilityEAP(responses);
  }

  assert.ok(est.iq >= 125, `Expected high IQ (>=125), got ${est.iq}`);
  assert.ok(est.percentile >= 95, `Expected >=95th percentile, got ${est.percentile}`);
  assert.ok(est.se < initialSe * 0.7, `Expected SE to drop significantly: ${est.se} vs ${initialSe}`);
  assert.ok(trials[trials.length - 1].difficulty > 1.5, 'Difficulty should escalate above b = 1.5');
});

test('3PL probability respects guessing asymptote and monotonicity', () => {
  const lowP = irtProbability(-6, 1.5, 0, 0.125);
  const midP = irtProbability(0, 1.5, 0, 0.125);
  const highP = irtProbability(6, 1.5, 0, 0.125);

  assert.ok(Math.abs(lowP - 0.125) < 0.005);
  assert.ok(Math.abs(midP - 0.5625) < 0.001);
  assert.ok(highP > 0.99);
});

test('IQ clamping and classifications behave sensibly', () => {
  assert.equal(thetaToIq(0), 100);
  assert.equal(thetaToIq(2), 130);
  assert.equal(thetaToIq(-2), 70);
  assert.equal(thetaToIq(10), 160);
  assert.equal(thetaToIq(-10), 55);
  assert.equal(thetaToPercentile(0), 50.0);
  assert.equal(classifyIq(132), 'Very Superior');
  assert.equal(classifyIq(100), 'Average');
});
