import assert from 'node:assert/strict';
import test from 'node:test';
import {
  classifyIq,
  createInitialEstimate,
  difficultyToTier,
  estimateAbilityEAP,
  iqToTheta,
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

test('custom starting IQ sets initial estimate, prior mean, and first item difficulty', () => {
  assert.equal(iqToTheta(130), 2);
  assert.equal(iqToTheta(70), -2);
  assert.equal(iqToTheta(200), 4);
  assert.equal(iqToTheta(10), -3);

  const highInit = createInitialEstimate(130);
  assert.equal(highInit.iq, 130);
  assert.equal(highInit.theta, 2);
  assert.ok(highInit.percentile > 97);

  const firstB = selectNextTargetDifficulty(highInit.theta, [], highInit.theta);
  assert.equal(firstB, 2.0);

  const emptyPrior = estimateAbilityEAP([], highInit.theta);
  assert.equal(emptyPrior.iq, 130);
});

test('upward pre-reversal jumps escalate rapidly and fast responses boost further', () => {
  const fastB1 = selectNextTargetDifficulty(0.4, [{ isCorrect: true, difficulty: 0.0, responseTimeMs: 4500 }]);
  const slowB1 = selectNextTargetDifficulty(0.4, [{ isCorrect: true, difficulty: 0.0, responseTimeMs: 20000 }]);
  assert.ok(fastB1 > slowB1, `Fast correct (${fastB1}) should jump higher than slow correct (${slowB1})`);
  assert.ok(fastB1 >= 0.85, `Expected >= 0.85 after fast correct, got ${fastB1}`);

  const fastB2 = selectNextTargetDifficulty(0.9, [
    { isCorrect: true, difficulty: 0.0, responseTimeMs: 4500 },
    { isCorrect: true, difficulty: fastB1, responseTimeMs: 5000 },
  ]);
  assert.ok(fastB2 >= 1.7, `Expected >= 1.70 by item 3 for fast outlier, got ${fastB2}`);
});

test('downward pre-reversal uses gentle first-miss step and boosts only on confirmed slow misses', () => {
  const after1Miss = selectNextTargetDifficulty(-0.4, [
    { isCorrect: false, difficulty: 0.0, responseTimeMs: 2000 },
  ]);
  assert.equal(after1Miss, -0.35, 'First miss should take gentle -0.35 step to guard against misclicks');

  const after2FastMisses = selectNextTargetDifficulty(-0.7, [
    { isCorrect: false, difficulty: 0.0, responseTimeMs: 2000 },
    { isCorrect: false, difficulty: -0.35, responseTimeMs: 2000 },
  ]);
  const after2SlowMisses = selectNextTargetDifficulty(-0.7, [
    { isCorrect: false, difficulty: 0.0, responseTimeMs: 20000 },
    { isCorrect: false, difficulty: -0.35, responseTimeMs: 20000 },
  ]);
  assert.ok(
    after2SlowMisses < after2FastMisses,
    `Slow confirmed miss (${after2SlowMisses}) should drop further than fast miss (${after2FastMisses})`
  );
});
