import { createServer } from 'node:http'
import { mkdirSync } from 'node:fs'
import { development } from './development.mjs'

const host = '127.0.0.1:47831'
const origin = 'http://' + host
function page(title, content) {
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
    <title>DevToolbox · Test checkout</title><style>
    body{font:15px/1.55 system-ui;background:#101115;color:#eeeef5;margin:0}
    main{max-width:560px;margin:7vh auto;padding:28px;background:#18191f;border:1px solid #353744;border-radius:9px}
    h1{font-size:23px;margin:18px 0 6px}small{color:#f3b888}p{color:#b7b9c9}
    label,input,textarea{display:block}label{margin:14px 0}
    input,textarea,code{background:#101115;border:1px solid #353744;color:inherit;padding:10px;box-sizing:border-box;width:100%;overflow-wrap:anywhere}
    code{display:block}button,a{color:#c8baff}button{background:#282a35;border:0;border-radius:5px;padding:10px 14px;cursor:pointer;margin:4px 6px 4px 0}
    button:first-of-type{background:#7246d6;color:white}</style><main>
    <strong>DevToolbox</strong> &nbsp; <small>LOCAL MOCK · No real payments</small>
    <h1>${title}</h1>${content}<p><a href="/">Manage devices</a> · <a href="/purchase">New mock purchase</a></p></main></html>`
}
const keyField =
  '<label>Purchase key<input type="password" name="key" required autocomplete="off" maxlength="67"></label>'
const manage = page(
  'Manage a license',
  `<p>Use your purchase key here only. Find the installation ID in Settings → License &amp; Subscription.</p>
  <form method="post" action="/manage">${keyField}
  <label>Installation ID<input name="device" maxlength="32" autocomplete="off"></label>
  <button name="action" value="activate">Activate</button><button name="action" value="restore">Restore</button>
  <button name="action" value="release">Release seat</button><button name="action" value="status">Check purchase</button></form>`,
)
const messages = new Set([
  'Invalid purchase key',
  'Invalid device or operation',
  'Device limit reached',
  'Payment not confirmed',
  'Use the new installation ID',
  'Subscription expired',
  'Purchase revoked',
  'Unknown device',
])
async function body(req) {
  const chunks = []
  let n = 0
  for await (const b of req) {
    if ((n += b.length) > 65536) throw new Error('Body too large')
    chunks.push(b)
  }
  return Buffer.concat(chunks)
}
export function localServer({ store, simulate }) {
  return createServer({ requestTimeout: 10000 }, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
    )
    res.setHeader('Referrer-Policy', 'same-origin')
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    const reply = (text, code = 200) => {
      res.statusCode = code
      res.end(text)
    }
    if (req.headers.host !== host) return reply('Local requests only', 403)
    const path = req.url
    try {
      if (req.method === 'GET') {
        if (path === '/purchase')
          return reply(
            page(
              'Lifetime license',
              '<p>One-time mock purchase. No card or personal information required.</p><form method="post" action="/orders"><button>Start mock checkout</button></form>',
            ),
          )
        if (path === '/') return reply(manage)
      }
      if (req.method !== 'POST') return reply('Not found', 404)
      if (path === '/webhook') {
        store.webhook(await body(req), req.headers)
        return reply('', 204)
      }
      if (
        req.headers.origin !== origin ||
        !req.headers['content-type']?.startsWith('application/x-www-form-urlencoded')
      )
        return reply('Invalid origin', 403)
      const fields = new URLSearchParams((await body(req)).toString())
      if (path === '/orders') {
        const { key, url } = store.checkout()
        return reply(
          page(
            'Save your mock purchase key',
            `<p>Keep this key for activation, recovery and transfer. It is displayed only once.</p><code>${key}</code>
          <form method="post" action="${url}"><button name="result" value="paid">Simulate success</button><button name="result" value="failed">Simulate failure</button></form>`,
          ),
        )
      }
      if (/^\/checkout\/[0-9a-f-]{36}$/.test(path)) {
        const result = fields.get('result')
        if (!['paid', 'failed'].includes(result)) return reply('Invalid outcome', 400)
        const changed = simulate(path.slice(10), result)
        return reply(
          page(
            !changed ? 'Check your purchase' : result === 'paid' ? 'Payment confirmed' : 'Payment failed',
            '<p>Use Manage devices to check the purchase and obtain a signed activation.</p>',
          ),
        )
      }
      if (path === '/manage') {
        const key = fields.get('key')
        const action = fields.get('action')
        if (action === 'status') {
          const { state, devices } = store.confirm(key)
          return reply(
            page(
              'Purchase ' + state,
              '<p>Active installations</p>' + devices.map((d) => '<code>' + d + '</code>').join(''),
            ),
          )
        }
        const grant = store.issue(key, fields.get('device'), action)
        return reply(
          page(
            'Signed response',
            `<p>Paste this response into DevToolbox or download it for the offline device. After releasing a seat, import this receipt on the previous installation.</p>
          <textarea readonly rows="9">${grant}</textarea><p><a download="toolbox.license" href="data:text/plain,${grant}">Download signed file</a></p>`,
          ),
        )
      }
      return reply('Not found', 404)
    } catch (error) {
      return reply(
        page(
          messages.has(error.message) ? error.message : 'Request rejected',
          '<p>Check your details. To transfer, release an existing installation first.</p>',
        ),
        400,
      )
    }
  })
}

if (import.meta.main) {
  if ((process.env.TOOLBOX_MODE ?? 'development') !== 'development') throw new Error('Mock server only')
  process.umask(0o077)
  mkdirSync('backend/.data', { recursive: true })
  const mock = development('backend/.data/review.sqlite')
  localServer(mock).listen(47831, '127.0.0.1', () => console.log('Local mock checkout at ' + origin))
}
