import type { Problem } from '@shared/types'

export function ProblemsList({ problems }: { problems: Problem[] }): React.JSX.Element | null {
  if (problems.length === 0) return null
  return (
    <section className="card problems">
      <h2>Problems</h2>
      <p className="muted">These files were skipped. Fix or delete them in the library folder.</p>
      <ul>
        {problems.map((p) => (
          <li key={`${p.path}:${p.message}`}>
            <code>{p.path}</code> - {p.message}
          </li>
        ))}
      </ul>
    </section>
  )
}
