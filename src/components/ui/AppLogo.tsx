import { useId } from 'react'

/** The OUCH app icon (same artwork as public/favicon.svg), inlined so it scales crisply and needs no request.
 * « Papier d'aube »: a peach paper going lilac at the bottom, a peach glow behind a coral sun, a white cloud edged in pale lilac,
 * the pulse in the indigo ink of the app's titles. */
export function AppLogo({
  size = 56,
  className,
  variant = 'ouch',
}: {
  size?: number
  className?: string
  /** `duo`: OUCH Duo's icon, the same mark on an indigo paper (duo/icon-source.svg), with no edge on the cloud. */
  variant?: 'ouch' | 'duo'
}) {
  const duo = variant === 'duo'
  const gradientId = useId()
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      width={size}
      height={size}
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={duo ? '#4a3f86' : '#ffeadc'} />
          <stop offset={duo ? '55%' : '50%'} stopColor={duo ? '#2f2a66' : '#f1e8ff'} />
          <stop offset="100%" stopColor={duo ? '#221e4c' : '#cdbcf7'} />
        </linearGradient>
        <radialGradient id={`${gradientId}-glow`} cx=".78" cy=".18" r=".7">
          <stop offset="0" stopColor="#ffb58a" stopOpacity={duo ? '.7' : '.85'} />
          <stop offset="1" stopColor="#ffb58a" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="512" height="512" rx="112" fill={`url(#${gradientId})`} />
      <rect width="512" height="512" rx="112" fill={`url(#${gradientId}-glow)`} />
      <g transform="translate(281 300) scale(1.12)">
        <g transform="translate(-78 -72)">
          <circle r="66" fill="#ff9a76" />
          <g stroke="#ff9a76" strokeWidth="14" strokeLinecap="round">
            <line x1="-90" y1="0" x2="-110" y2="0" />
            <line x1="-63.6" y1="-63.6" x2="-77.8" y2="-77.8" />
            <line x1="0" y1="-90" x2="0" y2="-110" />
            <line x1="63.6" y1="-63.6" x2="77.8" y2="-77.8" />
            <line x1="-63.6" y1="63.6" x2="-77.8" y2="77.8" />
          </g>
        </g>
        {/* The same cloud a little larger, in pale lilac, under the white one: its edge. */}
        {!duo && (
          <g fill="#d9ccf5" stroke="#d9ccf5" strokeWidth="6" strokeLinejoin="round">
            <rect x="-140" y="0" width="280" height="110" rx="55" />
            <circle cx="20" cy="-5" r="74" />
            <circle cx="-65" cy="20" r="52" />
          </g>
        )}
        <g fill="#ffffff">
          <rect x="-140" y="0" width="280" height="110" rx="55" />
          <circle cx="20" cy="-5" r="74" />
          <circle cx="-65" cy="20" r="52" />
        </g>
        <path
          d="M-116 50H-60L-38 8-8 92 22 12 40 50H116"
          fill="none"
          stroke="#2c2860"
          strokeWidth="15"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  )
}
