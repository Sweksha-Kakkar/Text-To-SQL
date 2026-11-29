import { useEffect, useState } from 'react'
import Icon from './Icon.jsx'
import Chart from './Chart.jsx'
import { downloadCsv, formatCell } from '../lib/format.js'

const ROWS_PER_PAGE = 50

function DataTable({ table, t }) {
  const [page, setPage] = useState(0)
  const pages = Math.max(1, Math.ceil(table.rows.length / ROWS_PER_PAGE))
  const rows = table.rows.slice(page * ROWS_PER_PAGE, (page + 1) * ROWS_PER_PAGE)
  return (
    <div className="panel data">
      <div className="data-head">
        <span>{t.ask.rows.replace('{n}', table.rows.length.toLocaleString('en-US'))}{table.truncated ? ` (${t.ask.truncated})` : ''}</span>
        <button type="button" className="chip" onClick={() => downloadCsv(table)}>{t.ask.download}</button>
      </div>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>{table.columns.map((c, i) => <th key={i} className={table.kinds[i] === 'number' ? 'num' : ''}>{c}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((row, r) => (
              <tr key={r}>
                {row.map((v, i) => <td key={i} className={table.kinds[i] === 'number' ? 'num' : ''}>{formatCell(v, table.columns[i])}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <div className="pager">
          <button type="button" className="chip" disabled={page === 0} onClick={() => setPage(page - 1)}>{t.ask.previous}</button>
          <span>{page + 1} / {pages}</span>
          <button type="button" className="chip" disabled={page === pages - 1} onClick={() => setPage(page + 1)}>{t.ask.next}</button>
        </div>
      )}
    </div>
  )
}

function Result({ table, t }) {
  if (table.rows.length === 1 && table.columns.length <= 4) {
    return (
      <div className="tiles">
        {table.columns.map((c, i) => (
          <div className="stat" key={i}><small>{c}</small><strong>{formatCell(table.rows[0][i], c)}</strong></div>
        ))}
      </div>
    )
  }
  return (
    <>
      <Chart table={table} t={t} />
      <DataTable table={table} t={t} />
    </>
  )
}

function Sql({ sql, label, t }) {
  const [copied, setCopied] = useState(false)
  const copy = () => navigator.clipboard?.writeText(sql).then(() => setCopied(true), () => {})
  return (
    <details className="fold">
      <summary>{label}</summary>
      <div className="fold-body">
        <button type="button" className="chip copy" onClick={copy}>{copied ? t.ask.copied : t.ask.copy}</button>
        <pre className="code">{sql}</pre>
      </div>
    </details>
  )
}

function Rating({ turn, onRate, t }) {
  const { rating, ratingError } = turn
  return (
    <div className="rating">
      <span>{t.ask.rateAsk}</span>
      <button type="button" className={`icon-btn ${rating === true ? 'on' : ''}`} onClick={() => onRate(true)}
        aria-pressed={rating === true} aria-label={t.ask.good} title={t.ask.good}>
        <Icon name="thumb" size={16} />
      </button>
      <button type="button" className={`icon-btn flip ${rating === false ? 'on' : ''}`} onClick={() => onRate(false)}
        aria-pressed={rating === false} aria-label={t.ask.bad} title={t.ask.bad}>
        <Icon name="thumb" size={16} />
      </button>
      {rating !== undefined && !ratingError && <small>{rating ? t.ask.savedGood : t.ask.savedBad}</small>}
      {ratingError && <small className="warn">{t.ask.rateFailed}</small>}
    </div>
  )
}

function Waiting({ startedAt, onStop, t }) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(timer)
  }, [])
  const seconds = Math.max(0, Math.floor((now - startedAt) / 1000))
  return (
    <div className="waiting" role="status">
      <span className="spinner" aria-hidden="true" />
      <span>{seconds < 20 ? t.ask.thinking : t.ask.slow} <span className="muted">{seconds}s</span></span>
      <button type="button" className="chip" onClick={onStop}>{t.ask.stop}</button>
    </div>
  )
}

// One question and its answer.
export default function Answer({ turn, isLast, onChoose, onRetry, onRate, onStop, t }) {
  const r = turn.result
  let body
  if (turn.status === 'loading') {
    body = <Waiting startedAt={turn.startedAt} onStop={onStop} t={t} />
  } else if (turn.status === 'failed') {
    body = (
      <div className="alert">
        <p>{t.ask.failures[turn.failure] || turn.failure}</p>
        <button type="button" className="chip" onClick={onRetry}>{t.ask.retry}</button>
      </div>
    )
  } else if (r.clarification) {
    body = (
      <div className="clarify">
        <p>{r.clarification}</p>
        {isLast && (
          <>
            <div className="samples left">
              {r.options.map((o) => <button type="button" key={o} className="chip" onClick={() => onChoose(o)}>{o}</button>)}
            </div>
            <small>{t.ask.pick}</small>
          </>
        )}
      </div>
    )
  } else if (!r.ok) {
    body = (
      <div className="alert">
        {r.errorCode === 'unanswerable' && r.explanation && <p className="strong">{r.explanation}</p>}
        <p>{t.ask.errors[r.errorCode] || r.error}</p>
        {r.errorCode !== 'unanswerable' && <button type="button" className="chip" onClick={onRetry}>{t.ask.retry}</button>}
        {r.errorCode === 'query' && r.error && <small>{r.error}</small>}
        {r.sql && <Sql sql={r.sql} label={t.ask.sql} t={t} />}
      </div>
    )
  } else {
    const empty = r.table.rows.length === 0
    body = (
      <>
        {r.summary && (
          <div className="summary">
            <span><Icon name="words" size={16} /> {t.ask.simple}</span>
            <p>{r.summary}</p>
          </div>
        )}
        {!r.summary && r.explanation && <p>{r.explanation}</p>}
        {r.assumptions.length > 0 && <p className="assume"><strong>{t.ask.assumed}</strong> {r.assumptions.join('; ')}</p>}
        {empty ? (
          <div className="alert soft">
            <p className="strong">{r.emptyIsCorrect ? t.ask.noMatch : t.ask.noRows}</p>
            {r.emptyNote && <p>{r.emptyNote}</p>}
          </div>
        ) : <Result table={r.table} t={t} />}
        {r.alternative && (
          <div className="alternative">
            <h4>{r.alternative.label}</h4>
            <Result table={r.alternative.table} t={t} />
            <Sql sql={r.alternative.sql} label={t.ask.suggestedSql} t={t} />
          </div>
        )}
        <Sql sql={r.sql} label={t.ask.sql} t={t} />
        <details className="fold">
          <summary>{t.ask.details}</summary>
          <div className="fold-body facts">
            {r.summary && r.explanation && <p>{r.explanation}</p>}
            <p><strong>{t.ask.tablesUsed}</strong> {r.tablesUsed.join(', ')}</p>
            {r.learned.length > 0 && <p><strong>{t.ask.learned}</strong> {r.learned.join('; ')}</p>}
            {r.attempts.map((a, i) => (
              <p key={i}><strong>{t.ask.attempt} {i + 1}:</strong> {a.model} · {a.seconds}s{a.error ? ` · ${a.error}` : ''}</p>
            ))}
          </div>
        </details>
        {!empty && <Rating turn={turn} onRate={onRate} t={t} />}
      </>
    )
  }
  return (
    <article className="turn">
      <p className="bubble you">{turn.question}</p>
      <div className="reply">{body}</div>
    </article>
  )
}
