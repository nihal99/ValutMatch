import { motion } from "framer-motion";

interface ConfidenceRingProps {
  value: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
}

export function ConfidenceRing({
  value,
  size = 68,
  strokeWidth = 6,
  label,
}: ConfidenceRingProps) {
  const clamped = Math.max(0, Math.min(100, value));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  const color =
    clamped >= 75
      ? "#10B981"
      : clamped >= 50
      ? "#F59E0B"
      : "#F43F5E";

  return (
    <div className="inline-flex flex-col items-center gap-1">
      <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="transparent"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth={strokeWidth}
          />
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="transparent"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: offset }}
            transition={{ duration: 0.9, ease: "easeOut" }}
          />
        </svg>
        <span className="absolute text-xs font-bold font-mono text-white">
          {clamped}%
        </span>
      </div>
      {label && <span className="text-[10px] uppercase tracking-wider text-slate-400">{label}</span>}
    </div>
  );
}
