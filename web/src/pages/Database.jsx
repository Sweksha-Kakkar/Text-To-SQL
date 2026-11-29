import { useEffect } from 'react'
import Icon from '../components/Icon.jsx'
import { useJson } from '../lib/useJson.js'

export default function Database({ t, chats }) {
  const d = t.database
  const { dataset } = chats.settings
  const list = useJson('/api/datasets')
  const schema = useJson(`/api/datasets/${encodeURIComponent(dataset)}/schema`)
  const choose = (name) => chats.setSettings((s) => ({ ...s, dataset: name }))

  // a deleted dataset must not stay selected
  useEffect(() => {
    if (list.data && !list.data.some((x) => x.name === dataset)) chats.setSettings((s) => ({ ...s, dataset: 'store' }))
  }, [list.data, dataset, chats.setSettings])

  const info = schema.data
  const links = info?.tables.flatMap((table) => table.columns
    .filter((c) => c.links)
    .map((c) => ({ from: table.name, to: c.links, column: c.name }))) || []

  const show = (name) => {
    const table = document.getElementById(`table-${name}`)
    if (!table) return
    table.open = true
    table.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div className="wrap page">
      <header className="page-head">
        <h1>{d.title}</h1>
        <p>{d.subtitle}</p>
      </header>

      <div className="toolbar">
        <label className="select-chip">
          <Icon name="database" size={15} />
          <span className="sr-only">{t.hero.dataset}</span>
          <select value={dataset} onChange={(e) => choose(e.target.value)}>
            {(list.data || [{ name: dataset, title: dataset }]).map((x) => <option key={x.name} value={x.name}>{x.title}</option>)}
          </select>
        </label>
        <a className="btn btn-primary btn-small" href="#/ask">{d.ask} <Icon name="arrow" size={15} /></a>
      </div>
      <p className="privacy"><Icon name="shield" size={18} /> {d.readOnly}</p>

      {schema.error && <div className="alert" role="alert"><p>{schema.error === 'offline' ? t.ask.failures.offline : schema.error}</p></div>}
      {schema.loading && <div className="waiting"><span className="spinner" /> {d.loading}</div>}

      {info && (
        <>
          <section className="block">
            <h2>{d.tables} ({info.tables.length})</h2>
            {info.tables.map((table) => (
              <details className="fold" id={`table-${table.name}`} key={`${dataset}-${table.name}`}
                open={info.tables.length === 1 || undefined}>
                <summary>
                  {table.name} <span className="muted">· {t.ask.rows.replace('{n}', table.rows.toLocaleString('en-US'))}</span>
                </summary>
                <div className="fold-body">
                  {table.comment && <p>{table.comment}</p>}
                  <div className="table-scroll">
                    <table className="wrap-cells">
                      <thead><tr><th>{d.column}</th><th>{d.type}</th><th>{d.about}</th></tr></thead>
                      <tbody>
                        {table.columns.map((c) => (
                          <tr key={c.name}>
                            <td><strong>{c.name}</strong></td>
                            <td className="muted">{c.type}</td>
                            <td>
                              {c.key && <span className="badge">{d.key}</span>}
                              {c.links && <span className="badge alt">{d.linksTo} {c.links}</span>}
                              {c.comment && <span>{c.comment} </span>}
                              {c.values.length > 0 && <span className="muted">{d.values} {c.values.join(', ')}</span>}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </details>
            ))}
          </section>

          {info.tables.length > 1 && (
            <section className="block">
              <h2>{d.links}</h2>
              <p>{links.length ? d.linksText : d.noLinks}</p>
              <div className="link-grid">
                {links.map((link) => (
                  <button type="button" className="link-row" key={`${link.from}-${link.column}`} onClick={() => show(link.from)}>
                    <strong>{link.from}</strong>
                    <Icon name="arrow" size={15} />
                    <strong>{link.to}</strong>
                    <small>{link.column}</small>
                  </button>
                ))}
              </div>
            </section>
          )}

          <section className="block">
            <h2>{info.builtin ? d.words : d.rules}</h2>
            <p>{info.builtin ? d.wordsText : info.rules.length ? d.rulesText : d.noRules}</p>
            {info.builtin ? (
              <div className="grid-2">
                {info.glossary.map((w) => (
                  <div className="panel" key={w.term}>
                    <h3>{w.term}</h3>
                    <p>{w.definition}</p>
                  </div>
                ))}
              </div>
            ) : (
              <>
                {info.rules.map((rule) => <div className="panel" key={rule}>{rule}</div>)}
                <a className="link" href="#/data">{t.data.editRules} <Icon name="arrow" size={14} /></a>
              </>
            )}
          </section>
        </>
      )}
    </div>
  )
}
