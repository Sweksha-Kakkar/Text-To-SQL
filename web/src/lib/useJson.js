import { useEffect, useState } from 'react'

// Read one address from the server. error is 'offline' when the server cannot be reached.
export function useJson(url) {
  const [state, setState] = useState({ url, data: null, error: '' })

  useEffect(() => {
    let wanted = true
    const done = (data, error) => wanted && setState({ url, data, error })
    fetch(url)
      .then(async (r) => {
        const body = await r.json().catch(() => null)
        if (r.ok && body) done(body, '')
        else done(null, typeof body?.detail === 'string' ? body.detail : `Error ${r.status}`)
      })
      .catch(() => done(null, 'offline'))
    return () => { wanted = false }
  }, [url])

  // while a new address is loading, do not show the previous one's data
  const current = state.url === url ? state : { data: null, error: '' }
  return { data: current.data, error: current.error, loading: !current.data && !current.error }
}
