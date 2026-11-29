import { useEffect, useState } from 'react'
import Nav from './components/Nav.jsx'
import Footer from './components/Footer.jsx'
import Home from './pages/Home.jsx'
import Ask from './pages/Ask.jsx'
import Data from './pages/Data.jsx'
import Database from './pages/Database.jsx'
import Results from './pages/Results.jsx'
import Help from './pages/Help.jsx'
import { useChats } from './lib/useChats.js'
import { LANGUAGES, translations } from './i18n.js'

const PAGES = ['home', 'ask', 'data', 'database', 'results', 'help']

// Small hash router: #/ask -> 'ask'. No extra library needed.
const pageFromHash = () => {
  const name = window.location.hash.replace(/^#\/?/, '').split('?')[0]
  return PAGES.includes(name) ? name : 'home'
}

const remembered = (key) => {
  try {
    return new URLSearchParams(window.location.search).get(key) || localStorage.getItem(key)
  } catch {
    return null
  }
}

const remember = (key, value) => {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* private browsing: the choice just lasts for this visit */
  }
}

export default function App() {
  const [page, setPage] = useState(pageFromHash)
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme || 'dark')
  const [lang, setLang] = useState(() => {
    const saved = remembered('lang')
    return LANGUAGES.some((l) => l.code === saved) ? saved : 'en'
  })
  const t = translations[lang]
  const chats = useChats()

  useEffect(() => {
    const onChange = () => {
      setPage(pageFromHash())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    remember('theme', theme)
  }, [theme])

  useEffect(() => {
    document.documentElement.lang = lang === 'hi' ? 'hi' : 'en'
    remember('lang', lang)
  }, [lang])

  return (
    <>
      <Nav t={t} page={page} theme={theme} setTheme={setTheme} lang={lang} setLang={setLang} />
      <main>
        {page === 'home' && <Home t={t} />}
        {page === 'ask' && <Ask t={t} lang={lang} chats={chats} />}
        {page === 'data' && <Data t={t} chats={chats} />}
        {page === 'database' && <Database t={t} chats={chats} />}
        {page === 'results' && <Results t={t} />}
        {page === 'help' && <Help t={t} />}
      </main>
      <Footer t={t} />
    </>
  )
}
