const REPO = 'https://github.com/Sweksha-Kakkar/Text-To-SQL'

export default function Footer({ t }) {
  const f = t.footer
  return (
    <footer className="footer">
      <div className="wrap footer-grid">
        <div className="footer-about">
          <a className="brand" href="#/">
            <img src="/logo.svg" alt="" width="28" height="28" />
            <span>TableTalk</span>
          </a>
          <p>{f.about}</p>
        </div>
        <div>
          <h3>{f.product}</h3>
          <a href="#/ask">{t.nav.ask}</a>
          <a href="#/data">{t.nav.data}</a>
          <a href="#/database">{t.nav.database}</a>
          <a href="#/results">{t.nav.results}</a>
        </div>
        <div>
          <h3>{f.learn}</h3>
          <a href="#/help">{t.nav.help}</a>
          <a href={REPO} target="_blank" rel="noreferrer">GitHub</a>
          <a href={`${REPO}#readme`} target="_blank" rel="noreferrer">{f.readme}</a>
        </div>
        <div>
          <h3>{f.built}</h3>
          <span>PostgreSQL</span>
          <span>Python · FastAPI</span>
          <span>React</span>
          <span>Google Gemini</span>
        </div>
      </div>
      <div className="wrap footer-bottom">
        <span>{f.madeBy}</span>
        <span>{f.privacy}</span>
      </div>
    </footer>
  )
}
