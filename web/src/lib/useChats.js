import { useCallback, useRef, useState } from 'react'

// One conversation per dataset. It lives above the pages, so switching pages keeps it.
export function useChats() {
  const [chats, setChats] = useState({})
  const [settings, setSettings] = useState({ dataset: 'store', explain: true, model: '', thinking: '' })
  const running = useRef(new Map()) // turn key -> AbortController
  const counter = useRef(0)

  const update = useCallback((dataset, key, change) => {
    setChats((all) => ({ ...all, [dataset]: (all[dataset] || []).map((t) => (t.key === key ? { ...t, ...change } : t)) }))
  }, [])

  const ask = useCallback(async ({ question, dataset, history, language, explain, model, thinking, allowClarify = true }) => {
    const key = `t${++counter.current}`
    const controller = new AbortController()
    running.current.set(key, controller)
    setChats((all) => ({ ...all, [dataset]: [...(all[dataset] || []), { key, question, status: 'loading', startedAt: Date.now() }] }))
    try {
      const response = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-TableTalk': '1' },
        signal: controller.signal,
        body: JSON.stringify({
          question, dataset, history, language, explain, allow_clarify: allowClarify,
          model: model || null, thinking: thinking || null,
        }),
      })
      const body = await response.json().catch(() => null)
      if (!response.ok || !body) {
        const detail = typeof body?.detail === 'string' ? body.detail : ''
        update(dataset, key, { status: 'failed', failure: detail || `Error ${response.status}` })
      } else {
        update(dataset, key, { status: 'done', result: body })
      }
    } catch (error) {
      update(dataset, key, { status: 'failed', failure: error.name === 'AbortError' ? 'stopped' : 'offline' })
    } finally {
      running.current.delete(key)
    }
  }, [update])

  const stop = useCallback(() => running.current.forEach((c) => c.abort()), [])
  const clear = useCallback((dataset) => {
    running.current.forEach((c) => c.abort())
    setChats((all) => ({ ...all, [dataset]: [] }))
  }, [])

  const forget = useCallback((dataset) => {
    setChats(({ [dataset]: gone, ...rest }) => rest)
    setSettings((s) => (s.dataset === dataset ? { ...s, dataset: 'store' } : s))
  }, [])

  return { chats, settings, setSettings, ask, stop, clear, update, forget }
}
