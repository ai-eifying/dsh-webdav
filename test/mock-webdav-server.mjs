/**
 * Minimal in-memory WebDAV server used by the plugin's unit tests and by the
 * live tool check. It implements the methods the plugin uses and requires HTTP
 * Basic authentication when a username is configured.
 */
import { createServer } from 'node:http'
import { pathToFileURL } from 'node:url'

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function decodePath(requestUrl) {
  const url = new URL(requestUrl, 'http://127.0.0.1')
  const segments = url.pathname.split('/').filter(Boolean).map(segment => decodeURIComponent(segment))
  return `/${segments.join('/')}`
}

function encodePath(path, directory) {
  if (path === '/') return '/'
  const encoded = path.slice(1).split('/').map(segment => encodeURIComponent(segment)).join('/')
  return `/${encoded}${directory ? '/' : ''}`
}

function parentOf(path) {
  if (path === '/') return undefined
  const index = path.lastIndexOf('/')
  return index <= 0 ? '/' : path.slice(0, index)
}

function baseName(path) {
  if (path === '/') return '/'
  return path.slice(path.lastIndexOf('/') + 1)
}

function etagFor(entry) {
  const body = entry.kind === 'file' ? entry.body : Buffer.alloc(0)
  return `"${body.length}-${entry.modified.getTime()}"`
}

export function createMockWebDavServer(options = {}) {
  const username = options.username ?? ''
  const password = options.password ?? ''
  const quiet = options.quiet === true
  const state = new Map()
  state.set('/', { kind: 'dir', modified: new Date() })

  function mkdirp(path) {
    if (path === '/') return
    let current = ''
    for (const segment of path.split('/').filter(Boolean)) {
      current += `/${segment}`
      if (state.has(current) && state.get(current).kind !== 'dir') throw new Error(`not a directory: ${current}`)
      if (!state.has(current)) state.set(current, { kind: 'dir', modified: new Date() })
    }
  }

  function putFile(path, content, contentType = 'text/plain; charset=utf-8') {
    if (path === '/') throw new Error('cannot write root')
    mkdirp(parentOf(path))
    if (state.has(path) && state.get(path).kind === 'dir') throw new Error(`is a directory: ${path}`)
    state.set(path, { kind: 'file', body: Buffer.from(content), contentType, modified: new Date() })
  }

  function removeTree(path) {
    state.delete(path)
    for (const key of [...state.keys()]) {
      if (key.startsWith(`${path}/`)) state.delete(key)
    }
  }

  function childrenOf(path) {
    const prefix = path === '/' ? '/' : `${path}/`
    return [...state.keys()].filter(key => {
      if (key === path || !key.startsWith(prefix)) return false
      const rest = key.slice(prefix.length)
      return rest !== '' && !rest.includes('/')
    })
  }

  function propfindXml(path, depth) {
    const entry = state.get(path)
    if (entry === undefined) return undefined
    const rows = []
    const add = key => {
      const item = state.get(key)
      const name = baseName(key)
      const directory = item.kind === 'dir'
      rows.push([
        '<D:response>',
        `<D:href>${escapeXml(encodePath(key, directory))}</D:href>`,
        '<D:propstat>',
        '<D:prop>',
        `<D:displayname>${escapeXml(name)}</D:displayname>`,
        `<D:resourcetype>${directory ? '<D:collection/>' : ''}</D:resourcetype>`,
        ...(directory ? [] : [`<D:getcontentlength>${item.body.length}</D:getcontentlength>`]),
        `<D:getlastmodified>${item.modified.toUTCString()}</D:getlastmodified>`,
        `<D:getcontenttype>${escapeXml(directory ? 'httpd/unix-directory' : (item.contentType ?? 'application/octet-stream'))}</D:getcontenttype>`,
        `<D:getetag>${escapeXml(etagFor(item))}</D:getetag>`,
        '</D:prop>',
        '<D:status>HTTP/1.1 200 OK</D:status>',
        '</D:propstat>',
        '</D:response>',
      ].join(''))
    }
    add(path)
    if (entry.kind === 'dir' && depth === '1') {
      for (const child of childrenOf(path)) add(child)
    }
    return `<?xml version="1.0" encoding="utf-8"?><D:multistatus xmlns:D="DAV:">${rows.join('')}</D:multistatus>`
  }

  async function readBody(request) {
    const chunks = []
    for await (const chunk of request) chunks.push(chunk)
    return Buffer.concat(chunks)
  }

  const server = createServer(async (request, response) => {
    let status = 500
    const send = (code, body = '', headers = {}) => {
      status = code
      const data = Buffer.isBuffer(body) ? body : Buffer.from(body)
      response.writeHead(code, { 'Content-Length': data.length, ...headers })
      response.end(data)
    }
    const method = request.method ?? 'GET'
    const path = decodePath(request.url ?? '/')
    try {
      if (username !== '' || password !== '') {
        const expected = `Basic ${Buffer.from(`${username}:${password}`, 'utf8').toString('base64')}`
        if (request.headers.authorization !== expected) {
          send(401, 'Authentication required', { 'WWW-Authenticate': 'Basic realm="webdav-test"' })
          return
        }
      }
      if (method === 'PROPFIND') {
        const depth = request.headers.depth === '1' ? '1' : '0'
        const xml = propfindXml(path, depth)
        if (xml === undefined) send(404, 'Not found')
        else send(207, xml, { 'Content-Type': 'application/xml; charset=utf-8' })
        return
      }
      if (method === 'GET') {
        const entry = state.get(path)
        if (entry === undefined) {
          send(404, 'Not found')
          return
        }
        if (entry.kind === 'dir') {
          send(405, 'Cannot GET a collection')
          return
        }
        const total = entry.body.length
        const contentType = entry.contentType ?? 'application/octet-stream'
        const range = /^bytes=(\d+)-(\d*)$/i.exec(request.headers.range ?? '')
        if (range !== null) {
          const start = Number(range[1])
          const requestedEnd = range[2] === '' ? total - 1 : Number(range[2])
          if (start >= total) {
            send(416, 'Range not satisfiable', { 'Content-Range': `bytes */${total}` })
            return
          }
          const end = Math.min(requestedEnd, total - 1)
          const body = entry.body.subarray(start, end + 1)
          send(206, body, {
            'Content-Type': contentType,
            'Content-Range': `bytes ${start}-${end}/${total}`,
            'Accept-Ranges': 'bytes',
          })
          return
        }
        send(200, entry.body, { 'Content-Type': contentType, 'Accept-Ranges': 'bytes' })
        return
      }
      if (method === 'PUT') {
        const body = await readBody(request)
        const parent = parentOf(path)
        const parentEntry = state.get(parent)
        if (parentEntry === undefined || parentEntry.kind !== 'dir') {
          send(409, 'Parent collection missing')
          return
        }
        const existing = state.get(path)
        if (existing !== undefined && existing.kind === 'dir') {
          send(405, 'Cannot PUT to a collection')
          return
        }
        state.set(path, {
          kind: 'file',
          body,
          contentType: request.headers['content-type'] ?? 'application/octet-stream',
          modified: new Date(),
        })
        send(existing === undefined ? 201 : 204)
        return
      }
      if (method === 'MKCOL') {
        await readBody(request)
        if (state.has(path)) {
          send(405, 'Resource already exists')
          return
        }
        const parentEntry = state.get(parentOf(path))
        if (parentEntry === undefined || parentEntry.kind !== 'dir') {
          send(409, 'Parent collection missing')
          return
        }
        state.set(path, { kind: 'dir', modified: new Date() })
        send(201)
        return
      }
      if (method === 'DELETE') {
        if (path === '/') {
          send(403, 'Cannot delete the server root')
          return
        }
        if (!state.has(path)) {
          send(404, 'Not found')
          return
        }
        removeTree(path)
        send(204)
        return
      }
      if (method === 'MOVE') {
        const source = state.get(path)
        if (source === undefined) {
          send(404, 'Not found')
          return
        }
        if (path === '/') {
          send(403, 'Cannot move the server root')
          return
        }
        const destinationHeader = request.headers.destination
        if (typeof destinationHeader !== 'string' || destinationHeader === '') {
          send(400, 'Destination header missing')
          return
        }
        const destination = decodePath(new URL(destinationHeader, 'http://127.0.0.1').pathname)
        if (destination === '/') {
          send(403, 'Cannot move to the server root')
          return
        }
        if (destination === path || destination.startsWith(`${path}/`)) {
          send(403, 'Cannot move a collection into itself')
          return
        }
        const destinationParent = state.get(parentOf(destination))
        if (destinationParent === undefined || destinationParent.kind !== 'dir') {
          send(409, 'Destination parent collection missing')
          return
        }
        const overwrite = request.headers.overwrite !== 'F'
        if (state.has(destination) && !overwrite) {
          send(412, 'Destination exists')
          return
        }
        const existed = state.has(destination)
        if (existed) removeTree(destination)
        const moved = []
        for (const key of [...state.keys()]) {
          if (key === path || key.startsWith(`${path}/`)) moved.push([key, state.get(key)])
        }
        for (const [key] of moved) state.delete(key)
        for (const [key, entry] of moved) state.set(`${destination}${key.slice(path.length)}`, entry)
        send(existed ? 204 : 201)
        return
      }
      send(405, 'Method not supported')
    } catch (error) {
      send(500, error instanceof Error ? error.message : String(error))
    } finally {
      if (!quiet) console.log(`[webdav-mock] ${method} ${path} -> ${status}`)
    }
  })

  return {
    server,
    state,
    mkdirp,
    putFile,
    removeTree,
    async start(port = 0, host = '127.0.0.1') {
      await new Promise((resolve, reject) => {
        server.once('error', reject)
        server.listen(port, host, resolve)
      })
      const address = server.address()
      return `http://${host}:${address.port}`
    },
    async close() {
      await new Promise((resolve, reject) => server.close(error => (error ? reject(error) : resolve())))
    },
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.argv[2] ?? process.env.WEBDAV_TEST_PORT ?? 38443)
  const username = process.argv[3] ?? ''
  const password = process.argv[4] ?? ''
  const mock = createMockWebDavServer({ username, password })
  mock.mkdirp('/base/docs')
  mock.putFile('/base/hello.txt', 'Hello from the WebDAV test server.\n')
  mock.putFile('/base/docs/guide.txt', 'WebDAV test guide.\n')
  const url = await mock.start(port, '127.0.0.1')
  console.log(`[webdav-mock] listening on ${url}${username === '' ? ' (anonymous)' : ' (HTTP Basic auth)'}`)
  const stop = () => { void mock.close().then(() => process.exit(0)) }
  process.on('SIGINT', stop)
  process.on('SIGTERM', stop)
}
