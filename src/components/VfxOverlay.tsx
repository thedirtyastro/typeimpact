import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useGameStore } from '../game/store';

export function VfxOverlay() {
  const gameState      = useGameStore((s) => s.gameState);
  const popups         = useGameStore((s) => s.popups);
  const callouts       = useGameStore((s) => s.callouts);
  const impactBursts   = useGameStore((s) => s.impactBursts);
  const flashActive    = useGameStore((s) => s.flashActive);
  const dangerFlash    = useGameStore((s) => s.dangerFlash);
  const pruneExpiredVfx = useGameStore((s) => s.pruneExpiredVfx);

  useEffect(() => {
    const id = window.setInterval(() => pruneExpiredVfx(Date.now()), 150);
    return () => window.clearInterval(id);
  }, [pruneExpiredVfx]);

  return (
    <div className="fixed inset-0 z-10 pointer-events-none overflow-hidden">

      {/* Mistake flash — brief red vignette */}
      {dangerFlash && (
        <div
          className="absolute inset-0"
          style={{
            background: 'radial-gradient(ellipse at center, transparent 30%, rgba(255,18,28,0.22) 100%)',
            border: '2px solid rgba(255,22,32,0.55)',
            boxShadow: 'inset 0 0 120px rgba(255,18,28,0.45)',
          }}
          data-testid="danger-flash-overlay"
          aria-hidden
        />
      )}

      {/* Combo flash frame — white border burst */}
      {flashActive && (
        <div
          className="absolute inset-0"
          style={{ border: '3px solid rgba(255,255,255,0.7)', boxShadow: 'inset 0 0 60px rgba(255,255,255,0.12)' }}
          aria-hidden
        />
      )}

      {/* Impact starbursts */}
      <AnimatePresence>
        {impactBursts.map((b) => (
          <motion.div
            key={b.id}
            initial={{ opacity: 1, scale: 0.4 }}
            animate={{
              opacity: [1, 1, 0],
              scale: b.isWordComplete ? [0.4, 1.3, 1.45] : [0.4, 1.0, 1.1],
            }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.44, times: [0, 0.5, 1], ease: 'easeOut' }}
            style={{
              left: `${Math.min(88, Math.max(12, b.x * 100))}%`,
              top:  `${Math.min(68, Math.max(22, b.y * 100))}%`,
            }}
            className="absolute -translate-x-1/2 -translate-y-1/2 flex items-center justify-center"
          >
            <svg
              viewBox="0 0 120 120"
              className={b.isWordComplete ? 'w-28 h-28' : 'w-18 h-18'}
              style={{ width: b.isWordComplete ? 112 : 72, height: b.isWordComplete ? 112 : 72 }}
              aria-hidden
            >
              <polygon
                points="60,5 71,38 106,22 83,50 114,64 81,75 100,106 67,85 58,114 47,83 16,102 35,69 6,57 37,44 18,15 49,36"
                fill="#ff4d18"
                stroke="#0e0e12"
                strokeWidth="2.5"
              />
              <polygon
                points="60,19 68,43 93,31 76,52 98,62 75,70 89,93 65,78 59,99 50,76 27,89 42,67 21,58 43,48 29,27 52,42"
                fill="rgba(255,255,255,0.92)"
              />
            </svg>
            <span className="absolute font-display-heavy text-[22px] text-[#ff4d18]" style={{ textShadow: '0 2px 0 #0e0e12' }}>
              {b.letter}
            </span>
          </motion.div>
        ))}
      </AnimatePresence>

      {/* Score popups */}
      <AnimatePresence>
        {popups.map((p) => (
          <motion.div
            key={p.id}
            initial={{ opacity: 1, y: 6, scale: 0.6 }}
            animate={{ opacity: [1, 1, 0], y: -48, scale: [0.6, 1.1, 0.95] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.8, times: [0, 0.55, 1], ease: 'easeOut' }}
            style={{
              left: `${Math.min(86, Math.max(14, p.x * 100))}%`,
              top:  `${Math.min(62, Math.max(20, p.y * 100 - 4))}%`,
            }}
            className="absolute -translate-x-1/2 -translate-y-1/2 font-display-heavy text-[24px] sm:text-[28px] tabular-nums arcade-stroke-orange whitespace-nowrap"
          >
            +{p.points}
          </motion.div>
        ))}
      </AnimatePresence>

      {/* Callout labels */}
      <AnimatePresence>
        {callouts.map((c) => (
          <motion.div
            key={c.id}
            initial={{ opacity: 1, scale: 0.5, rotate: c.tiltDeg - 5 }}
            animate={{ opacity: [1, 1, 0], scale: [0.5, 1.12, 0.98], rotate: c.tiltDeg }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.75, times: [0, 0.58, 1], ease: 'easeOut' }}
            style={{
              left: `${Math.min(84, Math.max(16, c.x * 100))}%`,
              top:  `${Math.min(60, Math.max(24, c.y * 100))}%`,
            }}
            className={`absolute -translate-x-1/2 -translate-y-1/2 font-display-heavy text-[26px] sm:text-[32px] uppercase tracking-wide whitespace-nowrap ${
              c.isDanger ? 'text-[#ff1e27]' : 'arcade-callout-text'
            }`}
          >
            {c.label}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
