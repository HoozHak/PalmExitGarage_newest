import { useEffect, useState } from 'react'

export function useSalesTax() {
  const [rate, setRate] = useState(null)
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/settings/tax', {signal: controller.signal, cache:'no-store'})
      .then(response => {
        if (!response.ok) throw new Error()
        return response.json()
      })
      .then(({tax_rate}) => {
        if (!Number.isFinite(tax_rate) || tax_rate < 0 || tax_rate > 1) throw new Error()
        setRate(tax_rate)
      })
      .catch(() => { if (!controller.signal.aborted) setError(true) })
    return () => controller.abort()
  }, [attempt])
  const retry = () => { setError(false); setAttempt(n => n + 1) }
  return {rate, error, retry}
}

export function partsTax(cents, rate) {
  return Math.round(cents * Math.round(rate * 10000) / 10000)
}
