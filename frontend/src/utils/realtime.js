export function subscribeUserRealtime(handlers = {}) {
  const token = sessionStorage.getItem('genpay_token')
  if (!token) return () => {}

  let source = null
  let retryTimer = null
  let closed = false

  const connect = () => {
    if (closed) return
    const url = `/api/realtime/stream?token=${encodeURIComponent(token)}`
    source = new EventSource(url)

    source.onopen = () => {
      handlers.onStatusChange?.(true)
    }

    const bind = (eventName, cb) => {
      if (!cb) return
      source.addEventListener(eventName, (e) => {
        try {
          cb(JSON.parse(e.data))
        } catch {
          cb(e.data)
        }
      })
    }

    bind('connected', handlers.onConnected)
    bind('upi-chat', handlers.onUpiChat)
    bind('transfer', handlers.onTransfer)
    bind('money-request', handlers.onMoneyRequest)
    bind('notification', handlers.onNotification)

    source.onerror = () => {
      handlers.onStatusChange?.(false)
      source?.close()
      if (!closed) {
        retryTimer = setTimeout(connect, 4000)
      }
    }
  }

  connect()

  return () => {
    closed = true
    if (retryTimer) clearTimeout(retryTimer)
    source?.close()
  }
}

export function subscribeOrbitSessionRealtime(sessionKey, { onMessage, onStatusChange } = {}) {
  if (!sessionKey) return () => {}

  let source = null
  let retryTimer = null
  let closed = false

  const connect = () => {
    if (closed) return
    source = new EventSource(`/api/orbit-payments/stream/${encodeURIComponent(sessionKey)}`)

    source.onopen = () => {
      onStatusChange?.(true)
    }

    source.addEventListener('connected', () => {
      onStatusChange?.(true)
    })

    source.addEventListener('orbit-sms', (e) => {
      try {
        onMessage?.(JSON.parse(e.data))
      } catch {
        // ignore malformed event
      }
    })

    source.onerror = () => {
      onStatusChange?.(false)
      source?.close()
      if (!closed) {
        retryTimer = setTimeout(connect, 4000)
      }
    }
  }

  connect()

  return () => {
    closed = true
    if (retryTimer) clearTimeout(retryTimer)
    source?.close()
  }
}
