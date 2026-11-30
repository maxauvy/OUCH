import { AppLogo } from '../components/ui/AppLogo'

/** OUCH's mark and "OUCH Duo", at the top of every screen: Duo is part of OUCH, and says so. In light mode the light logo of OUCH
 * (Duo's indigo tile was the darkest thing at the top of a pale page; the word « Duo » already tells the apps apart here), in dark
 * mode Duo's own indigo one. The phone's home screen keeps Duo's indigo icon, where the two apps sit side by side. Both are drawn
 * and the stylesheet shows one, so the page needs no script to follow the phone's mode. */
export function Brand({ size = 36 }: { size?: number }) {
  return (
    <p className="brand">
      <AppLogo size={size} className="brand-logo brand-logo-light" />
      <AppLogo size={size} className="brand-logo brand-logo-dark" variant="duo" />
      <span>
        OUCH <span className="brand-duo">Duo</span>
      </span>
    </p>
  )
}
