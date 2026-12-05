const REQUEST_TRACKER = new Map()

export function rateLimiter({ maxRequests = 100, windowMs = 60 * 1000 } = {}) {
  return (req, res, next) => {
    const key = req.user?.id || req.ip || 'anonymous'
    const now = Date.now()

    if (REQUEST_TRACKER.size > 10_000) {
      for (const [trackerKey, value] of REQUEST_TRACKER) if (now > value.resetTime) REQUEST_TRACKER.delete(trackerKey)
    }

    let record = REQUEST_TRACKER.get(key)
    if (!record || now > record.resetTime) {
      record = { count: 1, resetTime: now + windowMs }
      REQUEST_TRACKER.set(key, record)
    } else {
      record.count++
    }

    res.setHeader('X-RateLimit-Limit', maxRequests)
    res.setHeader('X-RateLimit-Remaining', Math.max(0, maxRequests - record.count))
    res.setHeader('X-RateLimit-Reset', Math.ceil(record.resetTime / 1000))

    if (record.count > maxRequests) {
      return res.status(429).json({
        ok: false,
        error: 'Muitos pedidos enviados. Aguarda alguns segundos antes de tentar novamente.',
      })
    }

    next()
  }
}
