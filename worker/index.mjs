// 只转发目录和插件代码这两种文件。内容有签名和 SHA-256，App 会自己核对，这里改不了
export const SOURCES = ['https://raw.githubusercontent.com/CleanClip/plugins/dist', 'https://cdn.jsdelivr.net/gh/CleanClip/plugins@dist']
const FRESH = 60, USABLE = 3600, YEAR = 31536000

export default {
  fetch: (request, env, ctx) => serve(request, { cache: caches.default, get: fetch, now: Date.now, later: p => ctx.waitUntil(p) }),
}

export async function serve(request, { cache, get, now, later }) {
  const { origin, pathname } = new URL(request.url)
  if (pathname === '/') return Response.redirect('https://github.com/CleanClip/plugins', 302)
  const isCatalog = pathname === '/catalog.json'
  if (!isCatalog && !/^\/js\/[A-Za-z0-9-]{1,140}\.js$/.test(pathname)) return new Response('Not found', { status: 404 })
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method not allowed', { status: 405, headers: { allow: 'GET, HEAD' } })

  // 缓存里的副本留很久：两处都取不到时还能用。目录过了一分钟就去取新的，一小时以内的先给用户、在后台取，不让人等；代码的文件名带哈希，不会变
  const key = new Request(origin + pathname), kept = await cache.match(key)
  const age = kept ? (now() - Number(kept.headers.get('x-saved'))) / 1000 : Infinity
  if (kept && (!isCatalog || age < FRESH)) return answer(kept, request, isCatalog)
  if (age < USABLE) { later(load(pathname, key, { cache, get, now })); return answer(kept, request, isCatalog) }
  const found = await load(pathname, key, { cache, get, now }) ?? kept
  return found ? answer(found, request, isCatalog) : new Response('Unavailable', { status: 502, headers: { 'cache-control': 'no-store' } })
}

/// 取来存好。都取不到就是 null，存着的不动
async function load(pathname, key, { cache, get, now }) {
  for (const source of SOURCES) {
    const found = await get(source + pathname, { signal: AbortSignal.timeout(5000) }).catch(() => null)
    if (!found?.ok) continue
    const body = await found.arrayBuffer()
    const copy = () => new Response(body, { headers: { 'cache-control': `public, max-age=${YEAR}`, 'x-saved': String(now()) } })
    await cache.put(key, copy())
    return copy()
  }
  return null
}

function answer(response, request, isCatalog) {
  return new Response(request.method === 'HEAD' ? null : response.body, { headers: {
    'content-type': isCatalog ? 'application/json' : 'text/javascript; charset=utf-8',
    'cache-control': isCatalog ? `public, max-age=${FRESH}` : `public, max-age=${YEAR}, immutable`,
    'x-content-type-options': 'nosniff', 'access-control-allow-origin': '*',
  } })
}
