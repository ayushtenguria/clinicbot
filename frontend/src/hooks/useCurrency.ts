import { useState, useEffect } from 'react'

export function useCurrency() {
  const [currency, setCurrency] = useState<'usd' | 'inr'>('usd')

  useEffect(() => {
    // Detect from browser locale/timezone
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
    const locale = navigator.language

    // If timezone is Asia/Kolkata or Asia/Calcutta, or locale starts with 'hi' or 'en-IN'
    if (tz?.includes('Kolkata') || tz?.includes('Calcutta') || locale?.includes('IN') || locale?.startsWith('hi')) {
      setCurrency('inr')
    }
  }, [])

  const symbol = currency === 'inr' ? '\u20B9' : '$'
  const formatPrice = (price: number) => {
    if (currency === 'inr') {
      return `\u20B9${price.toLocaleString('en-IN')}`
    }
    return `$${price}`
  }

  return { currency, setCurrency, symbol, formatPrice }
}
