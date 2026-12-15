import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';
import type { VerdictLevel } from '../types/audit';

interface RiskGaugeProps {
  score: number;
  baselineScore: number;
  verdictLevel: VerdictLevel;
  verdictLabel: string;
  pointsReduced: number;
  resolvedCount: number;
  compactHint?: string;
  compact?: boolean;
}

function useAnimatedNumber(target: number, durationMs = 460): number {
  const [display, setDisplay] = useState(target);
  const currentRef = useRef(target);

  useEffect(() => {
    const startVal = currentRef.current;
    if (startVal === target) return;

    const startTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      // easeOutExpo settling curve
      const eased = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
      const next = Math.round(startVal + (target - startVal) * eased);
      currentRef.current = next;
      setDisplay(next);
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [target, durationMs]);

  return display;
}

export function RiskGauge({
  score,
  baselineScore,
  verdictLevel,
  verdictLabel,
  pointsReduced,
  resolvedCount,
  compactHint,
  compact = false,
}: RiskGaugeProps) {
  const animatedScore = useAnimatedNumber(score);
  const radius = 68;
  const circumference = Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, animatedScore));
  const strokeOffset = circumference * (1 - clamped / 100);

  // Tip dot coordinates along the semicircle from 180deg (left) to 0deg (right)
  const angleRad = Math.PI * (1 - clamped / 100);
  const tipX = 90 + radius * Math.cos(angleRad);
  const tipY = 92 - radius * Math.sin(angleRad);

  const strokeColor =
    verdictLevel === 'high_risk'
      ? '#ef4444'
      : verdictLevel === 'negotiate'
        ? '#f59e0b'
        : '#10b981';

  const glowBg =
    verdictLevel === 'high_risk'
      ? 'from-red-500/12 via-red-500/0 to-transparent'
      : verdictLevel === 'negotiate'
        ? 'from-amber-500/12 via-amber-500/0 to-transparent'
        : 'from-emerald-500/15 via-emerald-500/0 to-transparent';

  const textClass =
    verdictLevel === 'high_risk'
      ? 'text-red-600 dark:text-red-400'
      : verdictLevel === 'negotiate'
        ? 'text-amber-600 dark:text-amber-400'
        : 'text-emerald-600 dark:text-emerald-400';

  const VerdictIcon =
    verdictLevel === 'high_risk'
      ? ShieldAlert
      : verdictLevel === 'negotiate'
        ? AlertTriangle
        : CheckCircle2;

  return (
    <div className="relative flex flex-col items-center justify-center">
      {/* Subtle reactive ambient aura */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -top-3 h-36 w-56 rounded-full bg-radial ${glowBg} blur-xl transition-colors duration-500`}
      />

      <div className={compact ? 'relative h-28 w-40' : 'relative h-36 w-52'}>
        <svg
          viewBox="0 0 180 112"
          className="h-full w-full overflow-visible"
          role="img"
          aria-label={`Risk score gauge showing ${score} out of 100`}
        >
          {/* Dashed architectural inner reference arc */}
          <path
            d="M 38 92 A 52 52 0 0 1 142 92"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.25"
            strokeDasharray="2 5"
            className="text-stone-300 dark:text-zinc-700"
          />
          {/* Background track arc */}
          <path
            d="M 22 92 A 68 68 0 0 1 158 92"
            fill="none"
            stroke="currentColor"
            strokeWidth="12"
            strokeLinecap="round"
            className="text-stone-200 dark:text-zinc-800"
          />
          {/* Smoothly animated active risk arc */}
          <path
            d="M 22 92 A 68 68 0 0 1 158 92"
            fill="none"
            stroke={strokeColor}
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeOffset}
            className="transition-[stroke] duration-300 ease-out"
          />
          {/* Tactile indicator tip */}
          <circle
            cx={tipX}
            cy={tipY}
            r="6"
            fill="#ffffff"
            stroke={strokeColor}
            strokeWidth="3.5"
            className="transition-[stroke] duration-300"
          />
          {/* Scale labels */}
          <text
            x="14"
            y="109"
            className="fill-stone-400 dark:fill-zinc-500 font-mono text-[9px]"
          >
            0
          </text>
          <text
            x="84"
            y="13"
            className="fill-stone-400 dark:fill-zinc-500 font-mono text-[9px]"
          >
            50
          </text>
          <text
            x="151"
            y="109"
            className="fill-stone-400 dark:fill-zinc-500 font-mono text-[9px]"
          >
            100
          </text>
        </svg>

        {/* Center live counting score */}
        <div className="absolute inset-x-0 bottom-1 flex flex-col items-center">
          <div className="flex items-baseline gap-1">
            <span
              className={`font-mono ${compact ? 'text-3xl' : 'text-4xl'} font-semibold tracking-tight tabular-nums transition-colors duration-300 ${textClass}`}
            >
              {animatedScore}
            </span>
            <span className="font-mono text-xs text-stone-400 dark:text-zinc-500 tabular-nums">
              /100
            </span>
          </div>
        </div>
      </div>

      <p
        className={`mt-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-center transition-colors duration-300 ${textClass}`}
      >
        <VerdictIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{verdictLabel}</span>
      </p>

      {pointsReduced > 0 ? (
        <p className="mt-1 font-mono text-[11px] font-medium text-emerald-600 dark:text-emerald-400 tabular-nums text-center animate-soft-scale">
          Safer by -{pointsReduced} pts from {baselineScore} ({resolvedCount} fix
          {resolvedCount === 1 ? '' : 'es'})
        </p>
      ) : !compact ? (
        <p className="mt-1 text-[11px] text-stone-500 dark:text-zinc-400 text-center">
          {compactHint ?? 'Toggle fixes below to watch your risk score drop live'}
        </p>
      ) : null}
    </div>
  );
}
