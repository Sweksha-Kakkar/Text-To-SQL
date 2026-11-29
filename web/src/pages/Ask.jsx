import { useEffect, useRef, useState } from 'react'
import Icon from '../components/Icon.jsx'
import Answer from '../components/Answer.jsx'

// Questions stay in English: they are what the app has been tested with.
const EXAMPLES = {
  store: [
    'Which 5 products made the most profit in FY2026?',
    'Show monthly revenue for 2025 with month-over-month growth',
    'Which products are low on stock in London Gateway?',
    'How many customers are active vs churned in each country?',
  ],
  ipl: ['Who are the top 5 run scorers of all time?', 'Which batter has hit the most sixes?', 'How many matches were played in each season?'],
  online_retail: ['Which 5 countries bring the most revenue?', 'How many orders were placed in each month of 2011?', 'Who are the top 5 customers by revenue?'],
}

export default function Ask({ t, lang, chats: store }) {
  const { chats, settings, setSettings, ask, stop, clear, update } = store
  const [datasets, setDatasets] = useState(null)
  const [detail, setDetail] = useState(null)
  const [options, setOptions] = useState(null)
  const [offline, setOffline] = useState(false)
  const [draft, setDraft] = useState('')
  const [panelOpen, setPanelOpen] = useState(false)
  const end = useRef(null)
  const started = useRef(false)

  const { dataset } = settings
  const turns = chats[dataset] || []
  const busy = turns.some((x) => x.status === 'loading')
  const current = datasets?.find((d) => d.name === dataset)

  const send = (question, name = dataset, extra = {}) => {
    const history = (chats[name] || []).filter((x) => x.result?.ok).slice(-3).map((x) => x.result.id)
    ask({ question, dataset: name, history, language: lang, explain: settings.explain, model: settings.model, thinking: settings.thinking, ...extra })
  }

  useEffect(() => {
    const get = (url) => fetch(url).then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
    get('/api/datasets').then((list) => {
      setDatasets(list)
      setOffline(false)
      // a deleted dataset must not stay selected
      setSettings((s) => (list.some((d) => d.name === s.dataset) ? s : { ...s, dataset: 'store' }))
    }).catch(() => setOffline(true))
    get('/api/options').then(setOptions).catch(() => {})
  }, [setSettings])

  useEffect(() => {
    setDetail(null)
    let wanted = true
    fetch(`/api/datasets/${encodeURIComponent(dataset)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => wanted && setDetail(d))
      .catch(() => {})
    return () => { wanted = false }
  }, [dataset])

  // A question typed on the home page arrives in the address: send it once.
  useEffect(() => {
    if (started.current) return
    started.current = true
    const params = new URLSearchParams(window.location.hash.split('?')[1] || '')
    const question = params.get('q')?.trim()
    const name = params.get('dataset') || dataset
    if (!question) return
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}#/ask`)
    setSettings((s) => ({ ...s, dataset: name }))
    send(question, name)
  })

  // Show the newest question, and again when its answer arrives.
  const last = turns[turns.length - 1]
  useEffect(() => {
    if (last) end.current?.querySelector('.turn:last-of-type')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [last?.key, last?.status])

  const submit = (e) => {
    e.preventDefault()
    const question = draft.trim()
    if (!question || busy) return
    setDraft('')
    send(question)
  }

  const rate = async (turn, helpful) => {
    update(dataset, turn.key, { rating: helpful, ratingError: false })
    try {
      const r = await fetch('/api/feedback', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'X-TableTalk': '1' },
        body: JSON.stringify({ id: turn.result.id, helpful }),
      })
      if (!r.ok) throw new Error(r.status)
    } catch {
      update(dataset, turn.key, { ratingError: true })
    }
  }

  const examples = EXAMPLES[dataset] || []
  const a = t.ask

  return (
    <div className="wrap workspace">
      <button type="button" className="btn btn-ghost btn-small panel-toggle" onClick={() => setPanelOpen(!panelOpen)} aria-expanded={panelOpen}>
        <Icon name="database" size={15} /> {a.settings}: {current?.title || dataset}
      </button>

      <aside className={`side ${panelOpen ? 'open' : ''}`}>
        <div className="side-block">
          <label htmlFor="dataset">{a.step1}</label>
          <select id="dataset" className="field" value={dataset} onChange={(e) => setSettings({ ...settings, dataset: e.target.value })}>
            {(datasets || [{ name: dataset, title: dataset }]).map((d) => <option key={d.name} value={d.name}>{d.title}</option>)}
          </select>
          <a className="link" href="#/data"><Icon name="upload" size={14} /> {t.hero.upload}</a>
        </div>

        {detail && (
          <details className="side-block">
            <summary>{a.inside} ({detail.tables.length})</summary>
            {detail.tables.map((table) => (
              <div className="schema" key={table.name}>
                <strong>{table.name}</strong>
                <span>{table.columns.join(', ')}</span>
              </div>
            ))}
          </details>
        )}

        <div className="side-block">
          <label className="switch">
            <input type="checkbox" checked={settings.explain} onChange={(e) => setSettings({ ...settings, explain: e.target.checked })} />
            <span>{a.explain}</span>
          </label>
          <small>{a.explainNote}</small>
        </div>

        {options && (
          <details className="side-block">
            <summary>{a.advanced}</summary>
            <label htmlFor="model">{a.model}</label>
            <select id="model" className="field" value={settings.model || options.defaultModel} onChange={(e) => setSettings({ ...settings, model: e.target.value })}>
              {options.models.map((m) => <option key={m}>{m}</option>)}
            </select>
            <label htmlFor="thinking">{a.thinkingLevel}</label>
            <select id="thinking" className="field" value={settings.thinking || options.defaultThinking} onChange={(e) => setSettings({ ...settings, thinking: e.target.value })}>
              {options.thinking.map((m) => <option key={m}>{m}</option>)}
            </select>
          </details>
        )}

        <button type="button" className="btn btn-ghost btn-small" onClick={() => clear(dataset)} disabled={!turns.length}>{a.clear}</button>
      </aside>

      <section className="chat" ref={end}>
        <header className="chat-head">
          <h1>{a.title}</h1>
          <p>{a.subtitle}</p>
        </header>

        {offline && <div className="alert"><p>{a.failures.offline}</p></div>}

        {!turns.length && (
          <div className="welcome">
            <ol>{a.how.map((line) => <li key={line}>{line}</li>)}</ol>
            {examples.length > 0 && <p className="strong">{a.try}</p>}
            <div className="examples">
              {examples.map((q) => (
                <button type="button" key={q} onClick={() => send(q)}><Icon name="chat" size={16} /> {q}</button>
              ))}
            </div>
            {!examples.length && detail && <p>{a.ownData}</p>}
          </div>
        )}

        {turns.map((turn, i) => (
          <Answer key={turn.key} turn={turn} t={t} isLast={i === turns.length - 1}
            onStop={stop}
            onRetry={() => send(turn.question)}
            onChoose={(option) => send(`${turn.question} (${option})`, dataset, { allowClarify: false })}
            onRate={(helpful) => rate(turn, helpful)} />
        ))}

        <form className="composer" onSubmit={submit}>
          <div className="ask-box">
            <label className="sr-only" htmlFor="ask-input">{t.hero.placeholder}</label>
            <textarea id="ask-input" rows="1" maxLength={600} value={draft} placeholder={t.hero.placeholder}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) submit(e) }} />
            <button className="send" type="submit" disabled={!draft.trim() || busy} aria-label={t.hero.send}>
              <Icon name="send" size={18} />
            </button>
          </div>
          <small>{a.disclaimer}</small>
        </form>
      </section>
    </div>
  )
}
