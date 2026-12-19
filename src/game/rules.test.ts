import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeTypingPatterns,
  buildWeakKeyFeedback,
  calculateAccuracy,
  calculateLetterPoints,
  calculateProgressPips,
  calculateStars,
  calculateWordBonus,
  calculateWpm,
  computeRunResults,
  formatScore,
  getComboStageTier,
  getKeyHand,
  getKeyZone,
  getStreakMultiplier,
  selectCallout,
  updateDangerLevel,
} from './rules';
import { getSequenceForRun, shuffleSequence } from './levels';

test('formatScore pads to 5 digits', () => {
  assert.equal(formatScore(0), '00000');
  assert.equal(formatScore(111), '00111');
  assert.equal(formatScore(7364), '07364');
});

test('streak multipliers and scoring scale with combo', () => {
  assert.equal(getStreakMultiplier(0), 1);
  assert.equal(getStreakMultiplier(15), 2);
  assert.equal(getStreakMultiplier(30), 3);
  assert.equal(getStreakMultiplier(45), 4);
  assert.ok(calculateLetterPoints(15) > calculateLetterPoints(1));
  assert.ok(calculateWordBonus(5, 30) > calculateWordBonus(3, 5));
});

test('danger level rises on error and cools on hit/word clear', () => {
  const afterErr = updateDangerLevel(0, 'error', 'medium');
  assert.equal(afterErr, 22);
  const afterClear = updateDangerLevel(afterErr, 'word_clear', 'medium');
  assert.equal(afterClear, 13);
  const capped = updateDangerLevel(90, 'error', 'hard');
  assert.equal(capped, 100);
});

test('progress pips map completed items cleanly onto 10 pips', () => {
  assert.equal(calculateProgressPips(0, 10), 0);
  assert.equal(calculateProgressPips(5, 10), 5);
  assert.equal(calculateProgressPips(10, 10), 10);
});

test('WPM and accuracy calculations are accurate', () => {
  assert.equal(calculateWpm(370, 60000), 74);
  assert.equal(calculateAccuracy(97, 100), 97);
  assert.equal(calculateAccuracy(0, 0), 100);
});

test('star rating awards 0 on fail and 1-3 on clear', () => {
  assert.equal(calculateStars(80, 95, 45, true), 0);
  assert.equal(calculateStars(74, 97, 45), 3);
  assert.equal(calculateStars(32, 85, 45), 2);
  assert.equal(calculateStars(20, 70, 45), 1);
});

test('weak key feedback identifies top missed keys or overload failure', () => {
  assert.equal(buildWeakKeyFeedback(97, { Q: 1 }), 'NO WEAK KEYS. GO FASTER.');
  assert.equal(
    buildWeakKeyFeedback(88, { Z: 3, Q: 2, A: 1 }),
    'WATCH KEYS: Z, Q. STAY STEADY.',
  );
  assert.ok(buildWeakKeyFeedback(50, {}, true).includes('DANGER METER'));
});

test('combo tiers and callouts trigger at expected milestones', () => {
  assert.equal(getComboStageTier(0), 0);
  assert.equal(getComboStageTier(14), 1);
  assert.equal(getComboStageTier(28), 2);
  assert.equal(getComboStageTier(48), 3);

  assert.equal(selectCallout(6, false), 'CRACK');
  assert.equal(selectCallout(4, true), 'SLAM');
  assert.equal(selectCallout(6, true), 'SMASH');
  assert.equal(selectCallout(12, true), 'BOOM');
  assert.equal(selectCallout(20, true), 'ON FIRE');
  assert.equal(selectCallout(32, true), 'BLAZING');
  assert.equal(selectCallout(46, true), 'OVERDRIVE');
});

test('getSequenceForRun and shuffleSequence avoid repeating first item', () => {
  const smallWords = getSequenceForRun(0, 'words', 'small');
  const hardWords = getSequenceForRun(0, 'words', 'hard');
  const sentences = getSequenceForRun(0, 'sentences', 'medium');
  assert.ok(smallWords.length >= 10);
  assert.ok(hardWords[0].length > smallWords[0].length);
  assert.ok(sentences.every((s) => s.includes(' ')));

  const shuffled = shuffleSequence(['ALPHA', 'BETA', 'GAMMA', 'DELTA'], 'ALPHA', () => 0);
  assert.equal(shuffled.length, 4);
  assert.notEqual(shuffled[0], 'ALPHA');
  assert.deepEqual([...shuffled].sort(), ['ALPHA', 'BETA', 'DELTA', 'GAMMA']);
});

test('key zone, hand mapping, and pattern analysis produce actionable report', () => {
  assert.equal(getKeyZone('E'), 'TOP ROW');
  assert.equal(getKeyZone('J'), 'HOME ROW');
  assert.equal(getKeyZone('Z'), 'BOTTOM ROW');
  assert.equal(getKeyZone('5'), 'NUMBERS');
  assert.equal(getKeyHand('E'), 'left');
  assert.equal(getKeyHand('K'), 'right');

  const report = analyzeTypingPatterns({
    mistakes: [
      { expected: 'E', typed: 'R', word: 'BEATS', reactionMs: 240 },
      { expected: 'E', typed: 'R', word: 'SPEED', reactionMs: 210 },
    ],
    wrongKeys: { E: 2 },
    hitChars: ['B', 'A', 'T', 'S', 'P', 'D'],
    solidWords: ['RAW'],
    elapsedMs: 1200,
    peakDanger: 44,
    failed: false,
  });

  assert.equal(report.topConfusions[0].expected, 'E');
  assert.equal(report.topConfusions[0].typed, 'R');
  assert.equal(report.topConfusions[0].count, 2);
  assert.equal(report.weakestZone?.zone, 'TOP ROW');
  assert.equal(report.solidWords[0], 'RAW');
  assert.ok(report.diagnosis.includes('E→R'));
});

test('computeRunResults builds complete results snapshot', () => {
  const res = computeRunResults({
    levelIndex: 0,
    levelNumber: '01',
    levelTitle: 'GRAVITY',
    mode: 'sentences',
    difficulty: 'medium',
    failed: false,
    targetWpmForThreeStars: 45,
    correctKeystrokes: 370,
    totalKeystrokes: 381,
    elapsedMs: 60000,
    score: 7364,
    maxCombo: 60,
    wrongKeys: {},
    hitChars: ['A', 'B', 'C'],
    solidWords: ['BUS', 'BUG'],
  });
  assert.equal(res.wpm, 74);
  assert.equal(res.accuracy, 97);
  assert.equal(res.stars, 3);
  assert.equal(res.mode, 'sentences');
  assert.ok(res.patternReport.diagnosis.includes('FLAWLESS'));
});
