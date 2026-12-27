import { IconCheck } from '@tabler/icons-react'
import { useTranslation } from '../../i18n'
import type { Step } from './SetupWizard'

/** Where one is in the setup, on a computer: the steps by name, under the buttons. The ones already seen lead back there; the ones ahead
 * are only named, since the questions depend on the answers before them. Drawn by `.setup-steps` where there is room for it. */
export function StepList({ steps, current, onGo }: { steps: Step[]; current: Step; onGo: (step: Step) => void }) {
  const t = useTranslation().setup
  const index = steps.indexOf(current)
  return (
    <nav aria-label={t.stepsLabel} className="setup-steps">
      <ol>
        {steps.map((step, i) => {
          const state = i < index ? 'past' : i === index ? 'current' : 'ahead'
          const content = (
            <>
              <span className="setup-dot" aria-hidden>
                {state === 'past' && <IconCheck size={12} stroke={3.5} />}
              </span>
              {t.stepNames[step]}
            </>
          )
          return (
            <li key={step} data-state={state}>
              {state === 'past' ? (
                <button type="button" onClick={() => onGo(step)}>
                  {content}
                </button>
              ) : (
                <span aria-current={state === 'current' ? 'step' : undefined}>{content}</span>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
