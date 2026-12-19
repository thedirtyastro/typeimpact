import { Difficulty, DIFFICULTY_CONFIG, GameMode } from './levels';

export type CalloutLabel =
  | 'CRACK'
  | 'SMASH'
  | 'SLAM'
  | 'BOOM'
  | 'ON FIRE'
  | 'BLAZING'
  | 'OVERDRIVE'
  | 'MISS!';

export type KeyZone = 'NUMBERS' | 'TOP ROW' | 'HOME ROW' | 'BOTTOM ROW' | 'SPACE';

export interface MistakeEvent {
  expected: string;
  typed: string;
  word: string;
  reactionMs: number;
}

export interface KeyConfusion {
  expected: string;
  typed: string;
  count: number;
}

export interface ZoneBreakdown {
  zone: KeyZone;
  hits: number;
  misses: number;
  accuracy: number;
}

export interface PatternReport {
  topConfusions: KeyConfusion[];
  weakestKeys: Array<{ key: string; misses: number }>;
  weakestZone: ZoneBreakdown | null;
  leftHandAccuracy: number;
  rightHandAccuracy: number;
  avgMsPerKey: number;
  peakDanger: number;
  diagnosis: string;
  solidWords: string[];
}

export interface RunResults {
  levelIndex: number;
  levelNumber: string;
  levelTitle: string;
  mode: GameMode;
  difficulty: Difficulty;
  failed: boolean;
  wpm: number;
  accuracy: number;
  stars: 0 | 1 | 2 | 3;
  score: number;
  maxCombo: number;
  feedbackLine: string;
  patternReport: PatternReport;
}

const LEFT_HAND_KEYS = new Set(
  '12345QWERTASDFGZXCVB'.split(''),
);
const NUMBER_KEYS = new Set('0123456789'.split(''));
const TOP_ROW_KEYS = new Set('QWERTYUIOP'.split(''));
const HOME_ROW_KEYS = new Set('ASDFGHJKL'.split(''));

export function getKeyZone(char: string): KeyZone {
  const c = char.toUpperCase();
  if (c === ' ' || c === 'SPACE' || c === 'SPC') return 'SPACE';
  if (NUMBER_KEYS.has(c)) return 'NUMBERS';
  if (TOP_ROW_KEYS.has(c)) return 'TOP ROW';
  if (HOME_ROW_KEYS.has(c)) return 'HOME ROW';
  return 'BOTTOM ROW';
}

export function getKeyHand(char: string): 'left' | 'right' | 'thumb' {
  const c = char.toUpperCase();
  if (c === ' ' || c === 'SPACE' || c === 'SPC') return 'thumb';
  return LEFT_HAND_KEYS.has(c) ? 'left' : 'right';
}

export function formatScore(score: number): string {
  const clamped = Math.max(0, Math.round(score));
  return String(clamped).padStart(5, '0');
}

export function getStreakMultiplier(combo: number): 1 | 2 | 3 | 4 {
  if (combo >= 45) return 4;
  if (combo >= 30) return 3;
  if (combo >= 15) return 2;
  return 1;
}

export function calculateLetterPoints(comboAfterHit: number): number {
  const mult = getStreakMultiplier(comboAfterHit);
  return (10 + Math.min(comboAfterHit, 60) * 2) * mult;
}

export function calculateWordBonus(wordLength: number, comboAfterHit: number): number {
  const mult = getStreakMultiplier(comboAfterHit);
  return (55 + wordLength * 16 + Math.min(comboAfterHit, 60) * 3) * mult;
}

export function calculateProgressPips(
  completedItems: number,
  totalItems: number,
  totalPips = 10,
): number {
  if (totalItems <= 0) return 0;
  const ratio = Math.max(0, Math.min(1, completedItems / totalItems));
  return Math.round(ratio * totalPips);
}

export function calculateWpm(correctChars: number, elapsedMs: number): number {
  if (correctChars <= 0) return 0;
  const minutes = Math.max(elapsedMs, 1500) / 60000;
  return Math.round(correctChars / 5 / minutes);
}

export function calculateAccuracy(
  correctKeystrokes: number,
  totalKeystrokes: number,
): number {
  if (totalKeystrokes <= 0) return 100;
  const pct = (correctKeystrokes / totalKeystrokes) * 100;
  return Math.max(0, Math.min(100, Math.round(pct)));
}

export function calculateStars(
  wpm: number,
  accuracy: number,
  targetWpm: number,
  failed = false,
): 0 | 1 | 2 | 3 {
  if (failed) return 0;
  if (accuracy >= 92 && wpm >= targetWpm) return 3;
  if (accuracy >= 80 && wpm >= Math.round(targetWpm * 0.65)) return 2;
  return 1;
}

export function updateDangerLevel(
  currentDanger: number,
  event: 'hit' | 'word_clear' | 'error',
  difficulty: Difficulty,
): number {
  const cfg = DIFFICULTY_CONFIG[difficulty];
  if (event === 'error') {
    return Math.min(100, currentDanger + cfg.dangerPerError);
  }
  if (event === 'word_clear') {
    return Math.max(0, currentDanger - cfg.dangerCoolPerWord);
  }
  return Math.max(0, currentDanger - 1.5);
}

export function buildWeakKeyFeedback(
  accuracy: number,
  wrongKeys: Record<string, number>,
  failed = false,
): string {
  if (failed) {
    return 'DANGER METER HIT 100%. COOL DOWN AND RETRY.';
  }

  const sorted = Object.entries(wrongKeys)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1]);

  if (sorted.length === 0 || accuracy >= 95) {
    return 'NO WEAK KEYS. GO FASTER.';
  }

  const topKeys = sorted
    .slice(0, 2)
    .map(([key]) => (key === ' ' ? 'SPACE' : key.toUpperCase()))
    .join(', ');

  return `WATCH KEYS: ${topKeys}. STAY STEADY.`;
}

export function analyzeTypingPatterns(params: {
  mistakes: MistakeEvent[];
  wrongKeys: Record<string, number>;
  hitChars: string[];
  solidWords: string[];
  elapsedMs: number;
  peakDanger: number;
  failed: boolean;
}): PatternReport {
  const confusionMap = new Map<string, KeyConfusion>();
  for (const m of params.mistakes) {
    const exp = m.expected === ' ' ? 'SPC' : m.expected.toUpperCase();
    const typ = m.typed === ' ' ? 'SPC' : m.typed.toUpperCase();
    const key = `${exp}->${typ}`;
    const existing = confusionMap.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      confusionMap.set(key, { expected: exp, typed: typ, count: 1 });
    }
  }
  const topConfusions = Array.from(confusionMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 3);

  const weakestKeys = Object.entries(params.wrongKeys)
    .filter(([, misses]) => misses > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([key, misses]) => ({
      key: key === ' ' ? 'SPC' : key.toUpperCase(),
      misses,
    }));

  const zoneTotals = new Map<KeyZone, { hits: number; misses: number }>();
  let leftHits = 0;
  let leftMisses = 0;
  let rightHits = 0;
  let rightMisses = 0;

  for (const ch of params.hitChars) {
    const zone = getKeyZone(ch);
    const entry = zoneTotals.get(zone) ?? { hits: 0, misses: 0 };
    entry.hits += 1;
    zoneTotals.set(zone, entry);

    const hand = getKeyHand(ch);
    if (hand === 'left') leftHits += 1;
    else if (hand === 'right') rightHits += 1;
  }

  for (const m of params.mistakes) {
    const zone = getKeyZone(m.expected);
    const entry = zoneTotals.get(zone) ?? { hits: 0, misses: 0 };
    entry.misses += 1;
    zoneTotals.set(zone, entry);

    const hand = getKeyHand(m.expected);
    if (hand === 'left') leftMisses += 1;
    else if (hand === 'right') rightMisses += 1;
  }

  const zoneBreakdowns: ZoneBreakdown[] = Array.from(zoneTotals.entries())
    .filter(([, v]) => v.hits + v.misses > 0)
    .map(([zone, v]) => ({
      zone,
      hits: v.hits,
      misses: v.misses,
      accuracy: calculateAccuracy(v.hits, v.hits + v.misses),
    }))
    .sort((a, b) => a.accuracy - b.accuracy || b.misses - a.misses);

  const weakestZone =
    zoneBreakdowns.length > 0 && zoneBreakdowns[0].misses > 0
      ? zoneBreakdowns[0]
      : null;

  const leftHandAccuracy = calculateAccuracy(leftHits, leftHits + leftMisses);
  const rightHandAccuracy = calculateAccuracy(rightHits, rightHits + rightMisses);

  const totalHits = params.hitChars.length;
  const avgMsPerKey =
    totalHits > 0 ? Math.round(params.elapsedMs / totalHits) : 0;

  let diagnosis = 'SOLID WORK. ZERO MISTAKE PATTERNS DETECTED.';
  if (params.failed) {
    const topConf = topConfusions[0];
    diagnosis = topConf
      ? `OVERLOAD TRIGGERED BY ${topConf.expected}→${topConf.typed} MISSES. SLOW DOWN RHYTHM.`
      : 'DANGER OVERLOAD. PRIORITIZE CLEAN ACCURACY OVER RAW SPEED.';
  } else if (topConfusions.length > 0) {
    const top = topConfusions[0];
    const handDiff = leftHandAccuracy - rightHandAccuracy;
    if (Math.abs(handDiff) >= 8) {
      const lagHand = handDiff > 0 ? 'RIGHT HAND' : 'LEFT HAND';
      diagnosis = `${lagHand} DRIFT ON ${top.expected}→${top.typed}. ANCHOR ${weakestZone?.zone ?? 'HOME ROW'}.`;
    } else if (weakestZone) {
      diagnosis = `${weakestZone.zone} SLIPS (${top.expected}→${top.typed}). KEEP FINGERS CENTERED.`;
    } else {
      diagnosis = `REPEATED ${top.expected}→${top.typed} SWAP. WATCH TRANSITION TIMING.`;
    }
  } else if (params.mistakes.length === 0 && params.solidWords.length > 0) {
    diagnosis = `FLAWLESS PRECISION ACROSS ALL ${params.solidWords.length} WORDS. PUSH SPEED HIGHER.`;
  }

  return {
    topConfusions,
    weakestKeys,
    weakestZone,
    leftHandAccuracy,
    rightHandAccuracy,
    avgMsPerKey,
    peakDanger: Math.round(params.peakDanger),
    diagnosis,
    solidWords: params.solidWords.slice(0, 6),
  };
}

export function selectCallout(
  combo: number,
  isWordComplete: boolean,
): CalloutLabel | null {
  if (isWordComplete) {
    if (combo >= 45) return 'OVERDRIVE';
    if (combo >= 30) return 'BLAZING';
    if (combo >= 18) return 'ON FIRE';
    if (combo >= 10) return 'BOOM';
    return combo >= 5 ? 'SMASH' : 'SLAM';
  }
  if (combo > 0 && combo % 6 === 0) {
    return 'CRACK';
  }
  return null;
}

export function getComboStageTier(combo: number): 0 | 1 | 2 | 3 {
  if (combo >= 45) return 3;
  if (combo >= 26) return 2;
  if (combo >= 12) return 1;
  return 0;
}

export function shouldTriggerFlashFrame(
  combo: number,
  isWordComplete: boolean,
): boolean {
  if (!isWordComplete) return false;
  return combo >= 6 && (combo >= 20 || combo % 6 === 0);
}

export function computeRunResults(params: {
  levelIndex: number;
  levelNumber: string;
  levelTitle: string;
  mode: GameMode;
  difficulty: Difficulty;
  failed: boolean;
  targetWpmForThreeStars: number;
  correctKeystrokes: number;
  totalKeystrokes: number;
  elapsedMs: number;
  score: number;
  maxCombo: number;
  wrongKeys: Record<string, number>;
  mistakes?: MistakeEvent[];
  hitChars?: string[];
  solidWords?: string[];
  peakDanger?: number;
}): RunResults {
  const wpm = calculateWpm(params.correctKeystrokes, params.elapsedMs);
  const accuracy = calculateAccuracy(
    params.correctKeystrokes,
    params.totalKeystrokes,
  );
  const adjustedTarget = Math.round(
    params.targetWpmForThreeStars * DIFFICULTY_CONFIG[params.difficulty].wpmMultiplier,
  );
  const stars = calculateStars(wpm, accuracy, adjustedTarget, params.failed);
  const feedbackLine = buildWeakKeyFeedback(
    accuracy,
    params.wrongKeys,
    params.failed,
  );
  const patternReport = analyzeTypingPatterns({
    mistakes: params.mistakes ?? [],
    wrongKeys: params.wrongKeys,
    hitChars: params.hitChars ?? [],
    solidWords: params.solidWords ?? [],
    elapsedMs: params.elapsedMs,
    peakDanger: params.peakDanger ?? 0,
    failed: params.failed,
  });

  return {
    levelIndex: params.levelIndex,
    levelNumber: params.levelNumber,
    levelTitle: params.levelTitle,
    mode: params.mode,
    difficulty: params.difficulty,
    failed: params.failed,
    wpm,
    accuracy,
    stars,
    score: Math.round(params.score),
    maxCombo: params.maxCombo,
    feedbackLine,
    patternReport,
  };
}
