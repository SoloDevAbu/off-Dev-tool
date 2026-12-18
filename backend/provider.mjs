// Provider adapters return a hosted URL and normalize an authenticated event.
// Real adapters must validate vendor account, line items, price and currency.
import { createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto'

export class PaymentProvider {
  checkout(_order) {
    throw new Error('Hosted checkout unavailable')
  }
  verify(_body, _headers, _now) {
    throw new Error('No verified event')
  }
}

export class MockProvider extends PaymentProvider {
  name = 'local'
  #secret = randomBytes(32)
  checkout({ id }) {
    return '/checkout/' + id
  }
  #mac(time, raw) {
    return createHmac('sha256', this.#secret)
      .update(time + '.')
      .update(raw)
      .digest()
  }
  simulate({ id, offer }, kind, now, event = randomUUID()) {
    const raw = Buffer.from(JSON.stringify({ order: id, offer, kind, event }))
    const time = String(now)
    return [raw, { 'x-time': time, 'x-signature': this.#mac(time, raw).toString('hex') }]
  }
  verify(raw, headers, now) {
    const time = headers['x-time']
    const signature = headers['x-signature']
    if (
      !/^\d{1,11}$/.test(time) ||
      Math.abs(now - Number(time)) > 300 ||
      !/^[\da-f]{64}$/.test(signature) ||
      !timingSafeEqual(Buffer.from(signature, 'hex'), this.#mac(time, raw))
    ) {
      throw new Error('Invalid webhook')
    }
    return JSON.parse(raw.toString())
  }
}
