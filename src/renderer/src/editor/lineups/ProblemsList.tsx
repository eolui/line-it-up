import { translateError } from '@shared/i18n'
import type { Problem } from '@shared/types'
import { useT } from '../../shared/i18n'

export function ProblemsList({ problems }: { problems: Problem[] }): React.JSX.Element | null {
  const t = useT()
  if (problems.length === 0) return null
  return (
    <section className="card problems">
      <h2>{t.lineups.problems}</h2>
      <p className="muted">{t.lineups.problemsHelp}</p>
      <ul>
        {problems.map((p) => (
          <li key={`${p.path}:${p.message}`}>
            <code>{p.path}</code> - {translateError(t, p.message)}
          </li>
        ))}
      </ul>
    </section>
  )
}
