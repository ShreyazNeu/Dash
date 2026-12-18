import { useEffect, useState } from 'react'

export function useToday() {
  const [today, setToday] = useState(() => new Date())
  useEffect(() => {
    function refresh() {
      setToday(new Date())
    }
    const nextHour = new Date()
    nextHour.setMinutes(60, 0, 0)
    const timer = window.setTimeout(refresh, nextHour.getTime() - Date.now())
    window.addEventListener('focus', refresh)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [today])
  return today
}
