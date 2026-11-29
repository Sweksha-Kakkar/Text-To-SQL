import { useEffect, useState } from 'react'
import Icon from './Icon.jsx'
import { LANGUAGES } from '../i18n.js'

const LINKS = ['home', 'ask', 'data', 'database', 'results', 'help']

export default function Nav({ t, page, theme, setTheme, lang, setLang }) {
  const [open, setOpen] = useState(false)
  useEffect(() => setOpen(false), [page]) // close the phone menu after choosing a page

  return (
    <header className="nav">
      <div className="wrap nav-row">
        <a className="brand" href="#/">
          <img src="/logo.svg" alt="" width="30" height="30" />
          <span>TableTalk</span>
        </a>

        <nav className={`nav-links ${open ? 'open' : ''}`} aria-label={t.nav.label}>
          {LINKS.map((id) => (
            <a key={id} href={id === 'home' ? '#/' : `#/${id}`} aria-current={page === id ? 'page' : undefined}>
              {t.nav[id]}
            </a>
          ))}
        </nav>

        <div className="nav-tools">
          <label className="lang">
            <Icon name="globe" size={16} />
            <span className="sr-only">{t.nav.language}</span>
            <select value={lang} onChange={(e) => setLang(e.target.value)}>
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>{l.label}</option>
              ))}
            </select>
          </label>
          <button className="icon-btn" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            aria-label={theme === 'dark' ? t.nav.day : t.nav.night} title={theme === 'dark' ? t.nav.day : t.nav.night}>
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={18} />
          </button>
          <a className="btn btn-primary btn-small nav-cta" href="#/ask">{t.nav.try}</a>
          <button className="icon-btn menu-btn" onClick={() => setOpen(!open)} aria-expanded={open}
            aria-label={t.nav.menu}>
            <Icon name={open ? 'close' : 'menu'} size={18} />
          </button>
        </div>
      </div>
    </header>
  )
}
