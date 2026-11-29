import { useEffect, useState } from 'react'
import Icon from '../components/Icon.jsx'

// Real figures from the demo store (question: top 3 sub-categories by profit in FY2026).
const PROFIT = [
  { name: 'Laptops', value: 302643 },
  { name: 'Cycling', value: 230376 },
  { name: 'Furniture', value: 115653 },
]

// Questions stay in English: they are what the app has been tested with.
const SAMPLES = [
  'Which 5 products made the most profit in FY2026?',
  'Which products are low on stock in London Gateway?',
  'How many customers are active vs churned in each country?',
]

const FEATURES = ['upload', 'words', 'question', 'chart', 'thumb', 'eye']
const SAFETY = ['shield', 'database', 'clock']

function AskBox({ t }) {
  const [question, setQuestion] = useState('')
  const [datasets, setDatasets] = useState([{ name: 'store', title: 'Demo store (ShopVerse)' }])
  const [dataset, setDataset] = useState('store')
  const [offline, setOffline] = useState(false)

  useEffect(() => {
    fetch('/api/datasets')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
      .then(setDatasets)
      .catch(() => setOffline(true))
  }, [])

  const send = (text) => {
    const params = new URLSearchParams({ dataset, q: text.trim() })
    window.location.hash = `#/ask?${params}`
  }
  const submit = (e) => {
    e.preventDefault()
    if (question.trim()) send(question)
  }

  return (
    <div className="ask-area">
      <form className="ask-box" onSubmit={submit}>
        <label className="sr-only" htmlFor="question">{t.hero.placeholder}</label>
        <textarea id="question" rows="2" value={question} placeholder={t.hero.placeholder}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) submit(e) }} />
        <div className="ask-tools">
          <label className="select-chip">
            <Icon name="database" size={15} />
            <span className="sr-only">{t.hero.dataset}</span>
            <select value={dataset} onChange={(e) => setDataset(e.target.value)}>
              {datasets.map((d) => <option key={d.name} value={d.name}>{d.title}</option>)}
            </select>
          </label>
          <a className="chip" href="#/data"><Icon name="upload" size={15} /> {t.hero.add}</a>
          <button className="send" type="submit" disabled={!question.trim()} aria-label={t.hero.send}>
            <Icon name="send" size={18} />
          </button>
        </div>
      </form>
      {offline && <p className="note warn">{t.hero.offline}</p>}
      <p className="hint">{t.hero.hint}</p>
      <div className="samples">
        {SAMPLES.map((s) => (
          <button key={s} type="button" className="chip" onClick={() => setQuestion(s)}>{s}</button>
        ))}
      </div>
    </div>
  )
}

function Preview({ t }) {
  const p = t.preview
  return (
    <div className="window">
      <div className="window-bar">
        <span className="dots"><i /><i /><i /></span>
        <span>{p.title}</span>
        <span className="tag">{p.tag}</span>
      </div>
      <div className="window-body">
        <div className="window-main">
          <div className="stats">
            <div className="stat"><small>{p.orders}</small><strong>14,211</strong></div>
            <div className="stat"><small>{p.products}</small><strong>300</strong></div>
            <div className="stat"><small>{p.tables}</small><strong>10</strong></div>
          </div>
          <div className="panel">
            <h4>{p.chart}</h4>
            {PROFIT.map((row, i) => (
              <div className="bar-row" key={row.name}>
                <span>{row.name}</span>
                <span className="bar-track">
                  <span className={`bar bar-${i}`} style={{ width: `${(row.value / PROFIT[0].value) * 100}%` }} />
                </span>
                <strong>${Math.round(row.value / 1000)}k</strong>
              </div>
            ))}
          </div>
        </div>
        <div className="window-chat">
          <p className="bubble you">{p.question}</p>
          <p className="bubble bot"><strong>{p.simple}</strong>{p.answer}</p>
          <pre className="code small">{`SELECT s.name, SUM(...) AS profit
FROM order_items oi
JOIN orders o     ON ...
JOIN products p   ON ...
JOIN categories s ON ...
GROUP BY s.name
ORDER BY profit DESC
LIMIT 3`}</pre>
        </div>
      </div>
    </div>
  )
}

export default function Home({ t }) {
  return (
    <>
      <section className="hero">
        <div className="glow" aria-hidden="true" />
        <div className="wrap center">
          <span className="pill"><i /> {t.hero.badge}</span>
          <h1>{t.hero.title1}<br /><span className="gradient">{t.hero.title2}</span></h1>
          <p className="lead">{t.hero.text}</p>
          <div className="actions">
            <a className="btn btn-primary" href="#/ask">{t.hero.start} <Icon name="arrow" size={17} /></a>
            <a className="btn btn-ghost" href="#/data"><Icon name="upload" size={17} /> {t.hero.upload}</a>
          </div>
          <AskBox t={t} />
        </div>
      </section>

      <section className="section wrap">
        <div className="split-head">
          <span className="eyebrow">{t.preview.eyebrow}</span>
          <h2>{t.preview.heading}</h2>
          <p>{t.preview.text}</p>
        </div>
        <Preview t={t} />
      </section>

      <section className="section wrap">
        <div className="head center">
          <span className="eyebrow">{t.how.eyebrow}</span>
          <h2>{t.how.heading}</h2>
        </div>
        <ol className="steps">
          {t.how.steps.map((step, i) => (
            <li className="card" key={step.title}>
              <span className="step-number">{i + 1}</span>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
              <p className="tip"><strong>{t.how.tip}</strong> {step.tip}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="section wrap">
        <div className="head center">
          <span className="eyebrow">{t.features.eyebrow}</span>
          <h2>{t.features.heading}</h2>
        </div>
        <div className="grid-3">
          {t.features.items.map((item, i) => (
            <article className="card" key={item.title}>
              <span className="icon-box"><Icon name={FEATURES[i]} /></span>
              <h3>{item.title}</h3>
              <p>{item.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="section wrap split">
        <div className="terminal-wrap">
          <pre className="terminal">
            <span className="muted">$ </span>DELETE FROM customers;{'\n'}
            <span className="bad">✕ Only SELECT queries are allowed (got DELETE).</span>{'\n\n'}
            <span className="muted">$ </span>SELECT country, COUNT(*){'\n'}
            {'  '}FROM customers GROUP BY country;{'\n'}
            <span className="good">✓ Safe: read-only query</span>
          </pre>
        </div>
        <div>
          <span className="eyebrow">{t.safety.eyebrow}</span>
          <h2>{t.safety.heading}</h2>
          <ul className="locks">
            {t.safety.items.map((item, i) => (
              <li key={item.title}>
                <span className="icon-box"><Icon name={SAFETY[i]} /></span>
                <div><h3>{item.title}</h3><p>{item.text}</p></div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="section wrap">
        <div className="head center">
          <span className="eyebrow">{t.tested.eyebrow}</span>
          <h2>{t.tested.heading}</h2>
          <p>{t.tested.text}</p>
        </div>
        <div className="grid-2">
          <article className="card score">
            <h3>{t.tested.demo}</h3>
            <p className="big"><span className="muted">64%</span> <Icon name="arrow" size={26} /> <span className="gradient">96%</span></p>
            <p>{t.tested.demoText}</p>
          </article>
          <article className="card score">
            <h3>{t.tested.real}</h3>
            <p className="big"><span className="muted">8/12</span> <Icon name="arrow" size={26} /> <span className="gradient">12/12</span></p>
            <p>{t.tested.realText}</p>
          </article>
        </div>
        <p className="note center">{t.tested.note}</p>
      </section>

      <section className="section wrap">
        <div className="cta">
          <h2>{t.cta.heading}</h2>
          <p>{t.cta.text}</p>
          <div className="actions">
            <a className="btn btn-primary" href="#/ask">{t.hero.start} <Icon name="arrow" size={17} /></a>
            <a className="btn btn-ghost" href="#/help">{t.cta.guide}</a>
          </div>
        </div>
      </section>
    </>
  )
}
