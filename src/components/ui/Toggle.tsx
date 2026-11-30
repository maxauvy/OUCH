export function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  /** Accessible name — the visible label sits next to the switch, not inside it. */
  label: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className="w-12 h-7 rounded-full relative shrink-0 transition-colors"
      style={{ background: checked ? 'var(--color-brand)' : 'var(--color-control-off)' }}
    >
      <span
        className="absolute top-1 w-5 h-5 rounded-full transition-all shadow"
        // On, the knob takes the brand's text colour: white on the deep indigo, dark on the lilac of dark mode (white there was 1.7:1).
        style={{ left: checked ? 24 : 4, background: checked ? 'var(--color-on-brand)' : '#ffffff' }}
      />
    </button>
  )
}
