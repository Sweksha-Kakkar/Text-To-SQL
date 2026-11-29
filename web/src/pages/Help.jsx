import Icon from '../components/Icon.jsx'

// Questions stay in English: they are what the app has been tested with.
const BETTER = [
  ['Show the best products', 'Show the top 5 products by revenue'],
  ['Sales report', 'Show monthly revenue for 2025'],
  ['Which customers are good?', 'Which 10 customers spent the most this year?'],
]

export default function Help({ t }) {
  const h = t.help
  return (
    <div className="wrap page">
      <header className="page-head">
        <h1>{h.title}</h1>
        <p>{h.subtitle}</p>
      </header>

      <section className="block">
        <h2>{h.startTitle}</h2>
        <ol className="steps four">
          {h.start.map((step, i) => (
            <li className="card" key={step.title}>
              <span className="step-number">{i + 1}</span>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="block">
        <h2>{h.betterTitle}</h2>
        <p>{h.betterText}</p>
        <div className="table-scroll plain">
          <table className="wrap-cells">
            <thead><tr><th>{h.vague}</th><th>{h.clear}</th></tr></thead>
            <tbody>
              {BETTER.map(([vague, clear]) => (
                <tr key={vague}>
                  <td className="muted">{vague}</td>
                  <td><a className="link" href={`#/ask?${new URLSearchParams({ dataset: 'store', q: clear })}`}>{clear} <Icon name="arrow" size={14} /></a></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="block">
        <h2>{h.insideTitle}</h2>
        <ol className="flow">
          {h.inside.map((line) => <li key={line}>{line}</li>)}
        </ol>
      </section>

      <section className="block">
        <h2>{h.faqTitle}</h2>
        {h.faq.map(([question, answer]) => (
          <details className="fold" key={question}>
            <summary>{question}</summary>
            <div className="fold-body"><p>{answer}</p></div>
          </details>
        ))}
      </section>

      <section className="block">
        <h2>{h.runTitle}</h2>
        <p>{h.runText}</p>
        <pre className="code">powershell -ExecutionPolicy Bypass -File scripts\start_website.ps1</pre>
      </section>

      <div className="cta">
        <h2>{t.cta.heading}</h2>
        <p>{t.cta.text}</p>
        <div className="actions">
          <a className="btn btn-primary" href="#/ask">{t.hero.start} <Icon name="arrow" size={17} /></a>
        </div>
      </div>
    </div>
  )
}
