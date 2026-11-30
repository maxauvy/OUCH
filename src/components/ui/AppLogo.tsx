import { useId } from 'react'

type Variant = 'ouch' | 'duo' | 'night'

/** The papers: top, middle, bottom, and how strong the peach glow is. */
const PAPER: Record<Variant, { stops: [string, string, string]; middle: string; glow: string }> = {
  ouch: { stops: ['#ffeadc', '#f1e8ff', '#cdbcf7'], middle: '50%', glow: '.85' },
  duo: { stops: ['#4a3f86', '#2f2a66', '#221e4c'], middle: '55%', glow: '.7' },
  // The night paper: the plum of OUCH's dark sky (--look-bg, --sky-0), so the tile melts into a dark header instead of glaring.
  night: { stops: ['#5a3d52', '#3b2a44', '#26203a'], middle: '55%', glow: '.6' },
}

/** The OUCH app icon (same artwork as public/favicon.svg), inlined so it scales crisply and needs no request.
 * « Papier d'aube »: a peach paper going lilac at the bottom, a peach glow behind a coral sun, a white cloud edged in pale lilac,
 * the pulse in the indigo ink of the app's titles.
 *
 * `adaptive`: on OUCH's own screens, the night paper in dark mode (index.css shows one of the two, following the phone or the
 * theme chosen in Settings). Not for what is always light: the doctor's report, the shared image. */
export function AppLogo({ adaptive = false, className, ...rest }: { size?: number; className?: string; variant?: Variant; adaptive?: boolean }) {
  if (!adaptive) return <LogoSvg className={className} {...rest} />
  return (
    <>
      <LogoSvg {...rest} className={`${className ?? ''} app-logo-day`} />
      <LogoSvg {...rest} variant="night" className={`${className ?? ''} app-logo-night`} />
    </>
  )
}

function LogoSvg({
  size = 56,
  className,
  variant = 'ouch',
}: {
  size?: number
  className?: string
  /** `duo`: OUCH Duo's icon, the same mark on an indigo paper (duo/icon-source.svg). `night`: OUCH on the plum of its dark sky.
   * Both without an edge on the cloud. */
  variant?: Variant
}) {
  const paper = PAPER[variant]
  // On the dark papers the white cloud stands out on its own: no lilac edge, and a slightly warmer white at night.
  const dark = variant !== 'ouch'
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
          <stop offset="0%" stopColor={paper.stops[0]} />
          <stop offset={paper.middle} stopColor={paper.stops[1]} />
          <stop offset="100%" stopColor={paper.stops[2]} />
        </linearGradient>
        <radialGradient id={`${gradientId}-glow`} cx=".78" cy=".18" r=".7">
          <stop offset="0" stopColor="#ffb58a" stopOpacity={paper.glow} />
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
        {!dark && (
          <g fill="#d9ccf5" stroke="#d9ccf5" strokeWidth="6" strokeLinejoin="round">
            <rect x="-140" y="0" width="280" height="110" rx="55" />
            <circle cx="20" cy="-5" r="74" />
            <circle cx="-65" cy="20" r="52" />
          </g>
        )}
        <g fill={variant === 'night' ? '#f6f1fb' : '#ffffff'}>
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
