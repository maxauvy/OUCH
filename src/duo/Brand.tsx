import { AppLogo } from '../components/ui/AppLogo'

/** Duo's icon (OUCH's mark on an indigo paper) and "OUCH Duo", at the top of every screen: Duo is part of OUCH, and says so. */
export function Brand({ size = 36 }: { size?: number }) {
  return (
    <p className="brand">
      <AppLogo size={size} className="brand-logo" variant="duo" />
      <span>
        OUCH <span className="brand-duo">Duo</span>
      </span>
    </p>
  )
}
