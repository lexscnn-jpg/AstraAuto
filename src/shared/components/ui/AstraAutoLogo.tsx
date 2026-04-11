'use client'

interface AstraAutoLogoProps {
  size?: number
  className?: string
}

/**
 * AstraAuto wordmark — NASA worm × SpaceX angular aesthetic.
 * Renders as inline SVG so it scales cleanly at any size.
 */
export default function AstraAutoLogo({ size = 36, className = '' }: AstraAutoLogoProps) {
  const w = size * 5.6
  const h = size

  return (
    // eslint-disable-next-line no-restricted-syntax -- wordmark SVG intentionally inline for gradient defs
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 280 50"
      width={w}
      height={h}
      className={className}
      aria-label="AstraAuto"
      role="img"
    >
      <defs>
        <linearGradient id="astra-gradient" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#60A5FA" />
          <stop offset="50%" stopColor="#818CF8" />
          <stop offset="100%" stopColor="#A78BFA" />
        </linearGradient>
        <linearGradient id="orbit-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#60A5FA" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#A78BFA" stopOpacity="0.4" />
        </linearGradient>
      </defs>

      {/* Orbital ring accent */}
      <ellipse
        cx="18"
        cy="25"
        rx="16"
        ry="7"
        fill="none"
        stroke="url(#orbit-gradient)"
        strokeWidth="1.4"
        transform="rotate(-25 18 25)"
        opacity="0.7"
      />

      {/* Core star dot */}
      <circle cx="18" cy="25" r="3.2" fill="url(#astra-gradient)" />
      <circle cx="18" cy="25" r="1.6" fill="white" opacity="0.9" />

      {/* "ASTRA" — uppercase, tracked, bold */}
      <text
        x="40"
        y="32"
        fontFamily="'Inter', 'SF Pro Display', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif"
        fontWeight="800"
        fontSize="26"
        letterSpacing="3"
        fill="currentColor"
      >
        ASTRA
      </text>

      {/* "AUTO" — lighter weight, same tracking */}
      <text
        x="162"
        y="32"
        fontFamily="'Inter', 'SF Pro Display', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif"
        fontWeight="400"
        fontSize="26"
        letterSpacing="3"
        fill="url(#astra-gradient)"
      >
        AUTO
      </text>

      {/* Fine separator line between words */}
      <rect x="158" y="14" width="1" height="22" rx="0.5" fill="currentColor" opacity="0.2" />
    </svg>
  )
}
