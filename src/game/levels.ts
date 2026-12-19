export type GameMode = 'words' | 'sentences';
export type Difficulty = 'small' | 'medium' | 'hard';

export interface LevelDefinition {
  id: string;
  numberStr: string;
  title: string;
  intensity: 1 | 2 | 3 | 4;
  targetWpmForThreeStars: number;
  wordsByDifficulty: Record<Difficulty, string[]>;
  sentencesByDifficulty: Record<Difficulty, string[]>;
}

export interface DifficultyConfig {
  label: string;
  subtitle: string;
  dangerPerError: number;
  dangerCoolPerWord: number;
  wpmMultiplier: number;
}

export const DIFFICULTY_CONFIG: Record<Difficulty, DifficultyConfig> = {
  small: {
    label: 'SMALL',
    subtitle: 'Short words · Forgiving danger',
    dangerPerError: 18,
    dangerCoolPerWord: 12,
    wpmMultiplier: 0.85,
  },
  medium: {
    label: 'MEDIUM',
    subtitle: 'Balanced pace · Standard danger',
    dangerPerError: 22,
    dangerCoolPerWord: 9,
    wpmMultiplier: 1.0,
  },
  hard: {
    label: 'HARD',
    subtitle: 'Complex drills · High danger',
    dangerPerError: 28,
    dangerCoolPerWord: 6,
    wpmMultiplier: 1.2,
  },
};

export const LEVELS: LevelDefinition[] = [
  {
    id: 'gravity',
    numberStr: '01',
    title: 'GRAVITY',
    intensity: 2,
    targetWpmForThreeStars: 45,
    wordsByDifficulty: {
      small: ['BUS', 'BUG', 'LEG', 'COAT', 'PARK', 'JAR', 'ZONE', 'WOLF', 'AGE', 'USE'],
      medium: [
        'BUS',
        'BUG',
        'LEG',
        'COAT',
        'PARK',
        'JAR',
        'ZONE',
        'WOLF',
        'AGE',
        'CHAIR',
        'USE',
        'QUIZ',
        'AIR',
        'ROCK',
      ],
      hard: [
        'GRAVITY',
        'QUARTZ',
        'VECTOR',
        'PRISM',
        'COBALT',
        'THRUST',
        'ZENITH',
        'IGNITE',
        'CHROME',
        'STROBE',
        'IMPACT',
        'ORBIT',
        'PULSE',
        'FORGE',
        'APEX',
        'BLAST',
      ],
    },
    sentencesByDifficulty: {
      small: [
        'CATS RUN FAST',
        'RED BUS STOP',
        'TYPE TO WIN',
        'JUMP HIGH NOW',
        'STAY ON TRACK',
      ],
      medium: [
        'FAST FINGERS SHATTER EVERY BLOCK',
        'KEEP THE COMBO BURNING BRIGHT',
        'STRONG GRAVITY PULLS THE WEIGHT',
        'STRIKE EACH KEY WITH POWER',
        'NEVER STOP BEFORE THE FINISH',
      ],
      hard: [
        'PRECISION BEATS RAW SPEED IN STAGE 1',
        'CHAIN 15 HITS TO IGNITE FEVER MODE',
        'AVOID THE RED DANGER ZONE AT ALL COSTS',
        'MAXIMUM VELOCITY BREAKS SOLID CHROME',
        'MASTER EVERY ROW ACROSS THE BOARD',
      ],
    },
  },
  {
    id: 'velocity',
    numberStr: '02',
    title: 'VELOCITY',
    intensity: 3,
    targetWpmForThreeStars: 52,
    wordsByDifficulty: {
      small: ['NOSE', 'BARN', 'JAM', 'MOON', 'NEST', 'GOLD', 'FARM', 'TREE', 'MILK', 'WIND'],
      medium: [
        'NOSE',
        'BARN',
        'JAM',
        'PLANT',
        'MOON',
        'NEST',
        'GRASS',
        'UNDER',
        'TRAIN',
        'GOLD',
        'UNCLE',
        'FARM',
        'OCEAN',
        'TREE',
      ],
      hard: [
        'VELOCITY',
        'TURBINE',
        'CYCLONE',
        'KINETIC',
        'FRACTAL',
        'REACTOR',
        'PHANTOM',
        'VOLTAGE',
        'CASCADE',
        'SONIC',
        'MATRIX',
        'ECLIPSE',
        'VORTEX',
        'BLAZING',
        'QUANTUM',
        'SHATTER',
      ],
    },
    sentencesByDifficulty: {
      small: [
        'MOON GLOWS BRIGHT',
        'TRAIN MOVES FAST',
        'FARM GROWS CORN',
        'GOLD SHINES PURE',
        'WIND BLOWS COLD',
      ],
      medium: [
        'SILVER TRAINS RACE THROUGH THE NIGHT',
        'GREEN PLANTS GROW UNDER WARM SUN',
        'OCEAN WAVES CRASH ON THE SHORE',
        'BUILD UP SPEED FOR DOUBLE POINTS',
        'CLEAN RHYTHM KEEPS THE STREAK ALIVE',
      ],
      hard: [
        'TURBINE ENGINES SPIN AT 9000 RPM',
        'KINETIC ENERGY SURGES THROUGH THE GRID',
        'ONE WRONG KEY SPIKES THE DANGER METER',
        'HOLD YOUR FOCUS THROUGH EVERY SENTENCE',
        'SPEED AND ACCURACY UNLOCK 3 STARS',
      ],
    },
  },
  {
    id: 'impact',
    numberStr: '03',
    title: 'IMPACT',
    intensity: 4,
    targetWpmForThreeStars: 58,
    wordsByDifficulty: {
      small: ['FIRE', 'BOLT', 'RING', 'STAR', 'BEAM', 'WAVE', 'CORE', 'HEAT', 'EDGE', 'SLAM'],
      medium: [
        'SPARK',
        'FORGE',
        'ANVIL',
        'BLAST',
        'CHROME',
        'PULSE',
        'PRISM',
        'QUARTZ',
        'COBALT',
        'VECTOR',
        'THRUST',
        'IGNITE',
        'STROBE',
        'ZENITH',
      ],
      hard: [
        'OVERDRIVE',
        'SHOCKWAVE',
        'TITANIUM',
        'RESONANCE',
        'CATALYST',
        'HYPERION',
        'SPECTRUM',
        'MAGNETIC',
        'DYNAMICS',
        'RADIANCE',
        'TERMINAL',
        'VALKYRIE',
        'MONOLITH',
        'STARBURST',
        'INFERNO',
        'APEX',
      ],
    },
    sentencesByDifficulty: {
      small: [
        'HEAVY ANVIL DROPS',
        'BRIGHT SPARK FLIES',
        'CORE GLOWS ORANGE',
        'SLAM THE TARGET',
        'BREAK THE STONE',
      ],
      medium: [
        'ORANGE LIGHTNING STRIKES FROM BELOW',
        'HEAVY SHOCKWAVES SHAKE THE FLOOR',
        'ANVIL AND FORGE SHAPE SOLID STEEL',
        'IGNITE THE COMBO FOR MAXIMUM SCORE',
        'PUSH PAST THE LIMIT TO CLEAR STAGE 3',
      ],
      hard: [
        'LEVEL 3 DEMANDS 100 PERCENT CONTROL',
        'SHOCKWAVES RIPPLE ACROSS ALL 5 ROWS',
        'DANGER OVERLOAD ENDS THE RUN INSTANTLY',
        'SHATTER EVERY MONOLITH WITH ZERO MERCY',
        'TYPE LIKE THUNDER TO CLAIM VICTORY',
      ],
    },
  },
  {
    id: 'overdrive',
    numberStr: '04',
    title: 'OVERDRIVE',
    intensity: 4,
    targetWpmForThreeStars: 64,
    wordsByDifficulty: {
      small: ['APEX', 'ZERO', 'HERO', 'NOVA', 'WARP', 'FLUX', 'VOLT', 'NEON', 'RUSH', 'ZOOM'],
      medium: [
        'KINETIC',
        'SHATTER',
        'BLAZING',
        'REACTOR',
        'PHANTOM',
        'VOLTAGE',
        'TURBINE',
        'CYCLONE',
        'FRACTAL',
        'QUANTUM',
        'VORTEX',
        'CASCADE',
        'MATRIX',
        'ECLIPSE',
      ],
      hard: [
        'ACCELERATION',
        'OBLITERATE',
        'THUNDERBOLT',
        'SUPERCHARGED',
        'INTERSTELLAR',
        'ELECTRONICS',
        'CALIBRATION',
        'CONVERGENCE',
        'SINGULARITY',
        'MEGATRONICS',
        'ASTRONOMICAL',
        'PERSEVERANCE',
        'INCOMPARABLE',
        'TRANSCENDENT',
        'OVERCLOCKED',
        'UNSTOPPABLE',
      ],
    },
    sentencesByDifficulty: {
      small: [
        'WARP SPEED NOW',
        'ZERO LIMITS LEFT',
        'FLUX CORE READY',
        'BLAZE TO VICTORY',
        'FINAL STAGE CLEAR',
      ],
      medium: [
        'OVERDRIVE ENGAGED AT FULL POWER',
        'QUANTUM REACTORS HUM WITH ENERGY',
        'BLAZING COMBOS PAINT THE STAGE PURPLE',
        'ZERO MISTAKES KEEPS DANGER AT BAY',
        'FINISH STRONG ON THE FINAL LEVEL',
      ],
      hard: [
        'STAGE 4 OVERDRIVE TESTS TRUE MASTERS',
        'UNLOCK 4X FEVER WITH 45 STRAIGHT HITS',
        'EVERY KEYSTROKE FIRES AN ENERGY BOLT',
        'SURVIVE THE HEAT AND CLEAR ALL ROUNDS',
        'CLAIM 3 STARS ON OVERDRIVE HARD MODE',
      ],
    },
  },
];

export function getLevelByIndex(index: number): LevelDefinition {
  const safeIndex = Math.max(0, Math.min(LEVELS.length - 1, index));
  return LEVELS[safeIndex];
}

export function getSequenceForRun(
  levelIndex: number,
  mode: GameMode,
  difficulty: Difficulty,
): string[] {
  const lvl = getLevelByIndex(levelIndex);
  return mode === 'sentences'
    ? lvl.sentencesByDifficulty[difficulty]
    : lvl.wordsByDifficulty[difficulty];
}

export function shuffleSequence(
  items: string[],
  avoidFirst?: string,
  rng: () => number = Math.random,
): string[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  if (avoidFirst && copy.length > 1 && copy[0] === avoidFirst) {
    const swapIdx = 1 + Math.floor(rng() * (copy.length - 1));
    [copy[0], copy[swapIdx]] = [copy[swapIdx], copy[0]];
  }
  return copy;
}
