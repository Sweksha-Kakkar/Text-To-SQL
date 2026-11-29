import { useCallback, useEffect, useRef, useState } from 'react'
import Icon from '../components/Icon.jsx'

const ACCEPT = '.csv,.tsv,.xlsx'
const HEADERS = { 'X-TableTalk': '1' }

const SAMPLE = `student,branch,subject,marks
Asha,CSE,DSA,88
Ravi,IT,DSA,67
Asha,CSE,DBMS,92
Ravi,IT,DBMS,75
Meena,ECE,DSA,81
Meena,ECE,DBMS,70
`

// Every request ends the same way: the JSON on success, a readable message otherwise.
async function call(url, options, offline) {
  let response
  try {
    response = await fetch(url, options)
  } catch {
    throw new Error(offline)
  }
  const body = await response.json().catch(() => null)
  if (!response.ok) throw new Error(typeof body?.detail === 'string' ? body.detail : `Error ${response.status}`)
  return body
}

const form = (files, extra = {}) => {
  const data = new FormData()
  files.forEach((f) => data.append('files', f))
  Object.entries(extra).forEach(([k, v]) => data.append(k, v))
  return data
}

function Upload({ t, onCreated, onAsk }) {
  const d = t.data
  const [files, setFiles] = useState([])
  const [tables, setTables] = useState(null)
  const [dropped, setDropped] = useState({})
  const [title, setTitle] = useState('')
  const [rules, setRules] = useState('')
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [done, setDone] = useState(null)
  const [over, setOver] = useState(false)
  const input = useRef(null)
  const offline = t.ask.failures.offline

  const reset = () => {
    setFiles([]); setTables(null); setDropped({}); setTitle(''); setRules(''); setError(''); setDone(null)
    if (input.current) input.current.value = ''
  }

  const choose = async (list) => {
    const chosen = [...list]
    if (!chosen.length) return
    reset()
    if (chosen.some((f) => !/\.(csv|tsv|xlsx)$/i.test(f.name))) return setError(d.wrongType)
    setBusy(d.reading)
    try {
      const found = await call('/api/uploads/preview', { method: 'POST', headers: HEADERS, body: form(chosen) }, offline)
      setFiles(chosen)
      setTables(found)
      setDropped(Object.fromEntries(found.map((x) => [x.name, x.private])))
      setTitle(chosen[0].name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 60))
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy('')
    }
  }

  const toggle = (table, column) => setDropped((all) => ({
    ...all,
    [table]: all[table].includes(column) ? all[table].filter((c) => c !== column) : [...all[table], column],
  }))

  const create = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(d.creating)
    try {
      const made = await call('/api/datasets', {
        method: 'POST', headers: HEADERS, body: form(files, { title: title.trim(), rules, drop: JSON.stringify(dropped) }),
      }, offline)
      setDone(made)
      setTables(null)
      onCreated()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy('')
    }
  }

  const drop = (e) => {
    e.preventDefault()
    setOver(false)
    if (!busy) choose(e.dataTransfer.files)
  }

  const sample = () => choose([new File([SAMPLE], 'sample_marks.csv', { type: 'text/csv' })])
  const step = done ? 3 : tables ? 2 : 1
  const nothingLeft = tables?.every((x) => (dropped[x.name] || []).length === x.columns.length)

  return (
    <div className="upload">
      <ol className="progress">
        {d.steps.map((label, i) => (
          <li key={label} className={i + 1 === step ? 'now' : i + 1 < step || done ? 'past' : ''} aria-current={i + 1 === step ? 'step' : undefined}>
            <span>{i + 1 < step || done ? <Icon name="check" size={14} /> : i + 1}</span>{label}
          </li>
        ))}
      </ol>

      {error && <div className="alert" role="alert"><p>{error}</p></div>}

      {done ? (
        <div className="welcome success">
          <h2>{d.created.replace('{name}', done.title)}</h2>
          {done.notes.map((n) => <p key={n}>{n}</p>)}
          <div className="actions">
            <button type="button" className="btn btn-primary" onClick={() => onAsk(done.name)}>{d.askNow} <Icon name="arrow" size={17} /></button>
            <button type="button" className="btn btn-ghost" onClick={reset}>{d.another}</button>
          </div>
        </div>
      ) : (
        <>
          <div className={`dropzone ${over ? 'over' : ''}`} onDrop={drop} onDragOver={(e) => { e.preventDefault(); setOver(true) }}
            onDragLeave={() => setOver(false)}>
            <span className="icon-box"><Icon name="upload" /></span>
            <p className="strong">{busy || (files.length ? files.map((f) => f.name).join(', ') : d.drop)}</p>
            <p>{d.types}</p>
            <div className="actions">
              <button type="button" className="btn btn-primary btn-small" disabled={!!busy} onClick={() => input.current.click()}>
                {files.length ? d.change : d.browse}
              </button>
              {!files.length && <button type="button" className="btn btn-ghost btn-small" disabled={!!busy} onClick={sample}>{d.sample}</button>}
            </div>
            <input ref={input} type="file" accept={ACCEPT} multiple hidden onChange={(e) => choose(e.target.files)} />
          </div>

          {tables && (
            <form onSubmit={create} className="upload-form">
              <h2>{d.checkTitle}</h2>
              <p>{d.checkText}</p>
              {tables.map((table) => (
                <div className="panel data" key={table.name}>
                  <div className="data-head">
                    <span><strong>{table.name}</strong> · {t.ask.rows.replace('{n}', table.rows.toLocaleString('en-US'))}</span>
                  </div>
                  <div className="column-picks">
                    {table.columns.map((column) => {
                      const keep = !dropped[table.name].includes(column)
                      return (
                        <label key={column} className={`chip ${keep ? '' : 'off'}`}>
                          <input type="checkbox" checked={keep} onChange={() => toggle(table.name, column)} />
                          {column}
                          {table.private.includes(column) && <em>{d.private}</em>}
                        </label>
                      )
                    })}
                  </div>
                  <div className="table-scroll">
                    <table>
                      <thead><tr>{table.columns.map((c) => <th key={c} className={dropped[table.name].includes(c) ? 'off' : ''}>{c}</th>)}</tr></thead>
                      <tbody>
                        {table.sample.map((row, r) => (
                          <tr key={r}>{row.map((v, i) => <td key={i} className={dropped[table.name].includes(table.columns[i]) ? 'off' : ''}>{v}</td>)}</tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}

              <h2>{d.nameTitle}</h2>
              <label htmlFor="title">{d.name}</label>
              <input id="title" className="field" required maxLength={60} value={title} onChange={(e) => setTitle(e.target.value)} />
              <label htmlFor="rules">{d.rules}</label>
              <textarea id="rules" className="field" rows="3" maxLength={4000} value={rules} placeholder={d.rulesExample}
                onChange={(e) => setRules(e.target.value)} />
              <p className="help">{d.rulesHelp}</p>
              {nothingLeft && <p className="warn">{d.noColumns}</p>}
              <button type="submit" className="btn btn-primary" disabled={!!busy || !title.trim() || nothingLeft}>
                {busy || d.create}
              </button>
            </form>
          )}
        </>
      )}
    </div>
  )
}

function Card({ item, t, onAsk, onDeleted }) {
  const d = t.data
  const [rules, setRules] = useState(null)
  const [sure, setSure] = useState(false)
  const [message, setMessage] = useState('')
  const offline = t.ask.failures.offline
  const url = `/api/datasets/${encodeURIComponent(item.name)}`

  const open = (e) => {
    if (e.target.open && rules === null) call(url, {}, offline).then((x) => setRules(x.rules)).catch((err) => setMessage(err.message))
  }
  const save = () => call(`${url}/rules`, { method: 'PUT', headers: { ...HEADERS, 'Content-Type': 'application/json' }, body: JSON.stringify({ rules }) }, offline)
    .then(() => setMessage(d.saved)).catch((e) => setMessage(e.message))
  const remove = () => call(url, { method: 'DELETE', headers: HEADERS }, offline)
    .then(() => onDeleted(item.name)).catch((e) => setMessage(e.message))

  return (
    <article className="card dataset-card">
      <span className="icon-box"><Icon name="file" /></span>
      <h3>{item.title}</h3>
      <p>{item.tables.join(', ')}</p>
      <div className="card-actions">
        <button type="button" className="btn btn-primary btn-small" onClick={() => onAsk(item.name)}>{d.askShort}</button>
        {!item.builtin && !sure && (
          <button type="button" className="btn btn-ghost btn-small" onClick={() => setSure(true)}><Icon name="trash" size={15} /> {d.delete}</button>
        )}
      </div>
      {sure && (
        <div className="alert">
          <p>{d.sure}</p>
          <div className="card-actions">
            <button type="button" className="btn btn-small danger" onClick={remove}>{d.yesDelete}</button>
            <button type="button" className="btn btn-ghost btn-small" onClick={() => setSure(false)}>{d.cancel}</button>
          </div>
        </div>
      )}
      {item.builtin ? <p className="help">{d.builtin}</p> : (
        <details className="fold" onToggle={open}>
          <summary>{d.editRules}</summary>
          <div className="fold-body">
            <textarea className="field" rows="4" maxLength={4000} aria-label={d.rules} value={rules ?? ''} disabled={rules === null}
              placeholder={d.rulesExample} onChange={(e) => { setRules(e.target.value); setMessage('') }} />
            <button type="button" className="btn btn-ghost btn-small" disabled={rules === null} onClick={save}>{d.save}</button>
          </div>
        </details>
      )}
      {message && <p className="help" role="status">{message}</p>}
    </article>
  )
}

export default function Data({ t, chats }) {
  const d = t.data
  const [list, setList] = useState(null)
  const [error, setError] = useState('')

  const load = useCallback(() => {
    call('/api/datasets', {}, t.ask.failures.offline)
      .then((x) => { setList(x); setError('') })
      .catch((e) => setError(e.message))
  }, [t])
  useEffect(load, [load])

  const onAsk = (name) => {
    chats.setSettings((s) => ({ ...s, dataset: name }))
    window.location.hash = '#/ask'
  }
  const onDeleted = (name) => {
    chats.forget(name)
    load()
  }

  return (
    <div className="wrap page">
      <header className="page-head">
        <h1>{d.title}</h1>
        <p>{d.subtitle}</p>
      </header>
      <p className="privacy"><Icon name="shield" size={18} /> {d.privacy}</p>

      <Upload t={t} onCreated={load} onAsk={onAsk} />

      <section className="mine">
        <h2>{d.mine}</h2>
        {error && <div className="alert"><p>{error}</p></div>}
        <div className="grid-3">
          {(list || []).map((item) => <Card key={item.name} item={item} t={t} onAsk={onAsk} onDeleted={onDeleted} />)}
        </div>
      </section>
    </div>
  )
}
