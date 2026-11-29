import { useState } from 'react'
import { useJson } from '../lib/useJson.js'

// Worst setup first, so the improvement reads left to right.
const SETUPS = ['schema_only', 'without rules', 'rag', 'rag_tables', 'with rules']
const LEVELS = ['easy', 'medium', 'hard']

const count = (rows) => ({ right: rows.filter((r) => r.correct).length, total: rows.length })
const percent = (rows) => (rows.length ? Math.round((count(rows).right / rows.length) * 100) : 0)

function Test({ t, title, text, run }) {
  const d = t.results
  const [onlyWrong, setOnlyWrong] = useState(false)
  const setups = SETUPS.filter((s) => run.rows.some((r) => r.setup === s))
  const of = (setup) => run.rows.filter((r) => r.setup === setup)
  const questions = [...new Map(run.rows.map((r) => [r.id, r])).values()]
  const shown = questions.filter((q) => !onlyWrong || run.rows.some((r) => r.id === q.id && !r.correct))
  const levels = LEVELS.filter((level) => run.rows.some((r) => r.level === level))

  return (
    <section className="block">
      <h2>{title}</h2>
      <p>{text}</p>
      <p className="help">{d.tested.replace('{date}', run.date)} {d.answeredBy} {run.models.join(', ')}</p>

      <div className="tiles">
        {setups.map((setup) => {
          const score = count(of(setup))
          return (
            <div className="stat" key={setup}>
              <small>{d.setups[setup]}</small>
              <strong>{percent(of(setup))}%</strong>
              <small>{d.score.replace('{n}', score.right).replace('{total}', score.total)}</small>
            </div>
          )
        })}
      </div>

      {levels.length > 0 && (
        <div className="panel">
          <h4>{d.byLevel}</h4>
          {levels.map((level) => (
            <div className="level" key={level}>
              <strong>{d.levels[level]}</strong>
              {setups.map((setup) => {
                const value = percent(of(setup).filter((r) => r.level === level))
                return (
                  <div className="bar-line" key={setup}>
                    <span className="bar-name">{d.setups[setup]}</span>
                    <span className="bar-area"><span className="bar-fill" style={{ width: `${value}%` }} /></span>
                    <span className="bar-value">{value}%</span>
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      )}

      <details className="fold">
        <summary>{d.questions} ({questions.length})</summary>
        <div className="fold-body">
          <label className="switch">
            <input type="checkbox" checked={onlyWrong} onChange={(e) => setOnlyWrong(e.target.checked)} />
            <span>{d.onlyWrong}</span>
          </label>
          <div className="table-scroll">
            <table className="wrap-cells">
              <thead>
                <tr>
                  <th>{d.question}</th>
                  {setups.map((s) => <th key={s}>{d.setups[s]}</th>)}
                </tr>
              </thead>
              <tbody>
                {shown.map((q) => (
                  <tr key={q.id}>
                    <td>
                      {q.question}
                      {run.rows.filter((r) => r.id === q.id && !r.correct && r.sql).map((r) => (
                        <details key={r.setup}>
                          <summary className="muted">{d.wrongSql} ({d.setups[r.setup]})</summary>
                          <pre className="code small">{r.sql}</pre>
                        </details>
                      ))}
                    </td>
                    {setups.map((setup) => {
                      const row = run.rows.find((r) => r.id === q.id && r.setup === setup)
                      return (
                        <td key={setup} className={row?.correct ? 'good' : 'bad'}>
                          {row ? (row.correct ? `✓ ${d.right}` : `✕ ${d.wrong}`) : '-'}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </details>
    </section>
  )
}

export default function Results({ t }) {
  const d = t.results
  const { data, error, loading } = useJson('/api/results')

  return (
    <div className="wrap page">
      <header className="page-head">
        <h1>{d.title}</h1>
        <p>{d.subtitle}</p>
      </header>
      <div className="welcome">
        <p className="strong">{d.howTitle}</p>
        <p>{d.how}</p>
      </div>

      {error && <div className="alert" role="alert"><p>{error === 'offline' ? t.ask.failures.offline : error}</p></div>}
      {loading && <div className="waiting"><span className="spinner" /></div>}

      {data && !data.demo && !data.real && <p>{d.missing}</p>}
      {data?.demo && <Test t={t} title={t.tested.demo} text={d.demoText} run={data.demo} />}
      {data?.real && <Test t={t} title={t.tested.real} text={d.realText} run={data.real} />}

      {data && <p className="privacy">{d.note}</p>}
    </div>
  )
}
