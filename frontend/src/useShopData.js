import { useState, useEffect } from 'react'

export function useShopData(url, refresh = false) {
  const [result, setResult] = useState({})
  const [attempt, retry] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      try {
        const response = await fetch(url, { signal: controller.signal })
        if (!response.ok) throw new Error()
        const data = await response.json()
        if (!controller.signal.aborted) setResult({data,url})
      } catch {
        if (!controller.signal.aborted) setResult({error:true,url})
      }
    }
    load()
    const timer = refresh && setInterval(load, 60000)
    if (refresh) window.addEventListener('focus', load)
    return () => {
      controller.abort()
      clearInterval(timer)
      window.removeEventListener('focus', load)
    }
  }, [url, attempt, refresh])
  return {...(result.url === url ? result : {}), retry: () => { setResult({}); retry(n => n + 1) }}
}
