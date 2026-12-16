/**
 * Dependency-free WebDAV client for the dsh-webdav plugin.
 *
 * The client talks to one configured WebDAV root. Tool paths are always
 * resolved below that root: leading slashes are ignored, `.` and `..` segments
 * are rejected, and every literal path segment is percent-encoded before it
 * reaches the server.
 */

const NAME = '(?:[A-Za-z_][A-Za-z0-9_.-]*:)?'
const PROPFIND_BODY = [
  '<?xml version="1.0" encoding="utf-8"?>',
  '<d:propfind xmlns:d="DAV:"><d:prop>',
  '<d:displayname/><d:resourcetype/><d:getcontentlength/>',
  '<d:getlastmodified/><d:getcontenttype/><d:getetag/>',
  '</d:prop></d:propfind>',
].join('')

/** Largest number of directory entries returned by one list call. */
export const MAX_LIST_ENTRIES = 1000

/** Error raised by the WebDAV client; status is set when the server answered. */
export class WebDavError extends Error {
  /**
   * @param {string} message - human-readable failure.
   * @param {{ code?: string, status?: number, cause?: unknown }} [options] - stable code and HTTP status.
   */
  constructor(message, options = {}) {
    super(message, options.cause === undefined ? undefined : { cause: options.cause })
    this.name = 'WebDavError'
    this.code = options.code ?? 'webdav/error'
    if (options.status !== undefined) this.status = options.status
  }
}

function describeError(error) {
  if (error instanceof Error) {
    const cause = error.cause
    return cause instanceof Error && cause.message ? `${error.message} (${cause.message})` : error.message
  }
  return String(error)
}

function invalidConfig(message) {
  return new WebDavError(message, { code: 'webdav/invalid-config' })
}

/**
 * Validate and normalize the configured server URL.
 * @param {unknown} raw - configured URL.
 * @returns {URL} URL with a trailing slash.
 */
export function normalizeRootUrl(raw) {
  if (typeof raw !== 'string' || raw.trim() === '') {
    throw invalidConfig('WebDAV is not configured. Open Plugins, select WebDAV, choose Configure, and set the server URL.')
  }
  let url
  try {
    url = new URL(raw.trim())
  } catch (cause) {
    throw invalidConfig(`WebDAV server URL "${raw.trim()}" is not a valid URL.`)
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw invalidConfig('WebDAV server URL must use http:// or https://.')
  }
  if (url.username || url.password) {
    throw invalidConfig('WebDAV server URL must not contain a username or password; set them in the username and password fields.')
  }
  if (url.search || url.hash) {
    throw invalidConfig('WebDAV server URL must not contain a query string or fragment.')
  }
  if (!url.pathname.endsWith('/')) url.pathname = `${url.pathname}/`
  return url
}

/** Split the configured root path into literal, unencoded segments. */
function basePathSegments(raw) {
  if (raw === undefined || raw === null) return []
  if (typeof raw !== 'string') throw invalidConfig('Remote root path must be a string.')
  const text = raw.trim()
  if (text === '' || text === '/') return []
  if (!text.startsWith('/')) throw invalidConfig('Remote root path must start with "/".')
  if (text.includes('?') || text.includes('#') || text.includes('\\')) {
    throw invalidConfig('Remote root path must not contain "?", "#", or backslashes.')
  }
  const segments = text.split('/').filter(segment => segment !== '')
  if (segments.some(segment => segment === '.' || segment === '..')) {
    throw invalidConfig('Remote root path must not contain "." or ".." segments.')
  }
  if (segments.some(segment => /[\u0000-\u001f]/.test(segment))) {
    throw invalidConfig('Remote root path must not contain control characters.')
  }
  return segments
}

/**
 * Build the effective WebDAV root: server URL plus the configured remote root path.
 * @param {unknown} rawUrl - configured server URL.
 * @param {unknown} rawBasePath - configured path below the server URL.
 * @returns {URL} effective root with a trailing slash.
 */
export function buildRootUrl(rawUrl, rawBasePath = '/') {
  const root = normalizeRootUrl(rawUrl)
  const segments = basePathSegments(rawBasePath)
  if (segments.length > 0) {
    root.pathname = `${root.pathname}${segments.map(segment => encodeURIComponent(segment)).join('/')}/`
  }
  return root
}

/**
 * Parse one model-supplied path. Leading slashes are ignored; empty segments are dropped.
 * @param {unknown} path - path relative to the configured WebDAV root.
 * @returns {string[]} validated literal segments.
 */
export function normalizeRequestPath(path) {
  if (path === undefined || path === null) return []
  if (typeof path !== 'string') throw invalidConfig('WebDAV path must be a string.')
  if (path.includes('\\')) throw invalidConfig('WebDAV paths must use forward slashes.')
  if (/[\u0000-\u001f]/.test(path)) throw invalidConfig('WebDAV paths must not contain control characters.')
  const trimmed = path.replace(/^\/+/, '').replace(/\/+$/, '')
  if (trimmed === '') return []
  const segments = trimmed.split('/').filter(segment => segment !== '')
  if (segments.some(segment => segment === '.' || segment === '..')) {
    throw invalidConfig('WebDAV paths must not contain "." or ".." segments.')
  }
  return segments
}

/**
 * Render path segments for model-facing results.
 * @param {readonly string[]} segments - literal segments.
 * @returns {string} absolute-looking path inside the configured root.
 */
export function displayPath(segments) {
  return segments.length === 0 ? '/' : `/${segments.join('/')}`
}

function targetUrl(root, segments) {
  const url = new URL(root.href)
  url.pathname = `${root.pathname}${segments.map(segment => encodeURIComponent(segment)).join('/')}`
  return url
}

function relativePathOf(url, root) {
  const rootPath = root.pathname
  let pathname = url.pathname
  if (pathname === rootPath.slice(0, -1)) return '/'
  if (!pathname.startsWith(rootPath)) return undefined
  const rest = pathname.slice(rootPath.length).replace(/\/+$/, '')
  if (rest === '') return '/'
  const segments = []
  for (const encoded of rest.split('/')) {
    let decoded
    try {
      decoded = decodeURIComponent(encoded)
    } catch {
      return undefined
    }
    if (decoded === '' || decoded === '.' || decoded === '..' || decoded.includes('/') || decoded.includes('\0')) return undefined
    segments.push(decoded)
  }
  return `/${segments.join('/')}`
}

function decodeXml(value) {
  return value
    .replace(/&#x([0-9a-f]+);/gi, (all, hex) => {
      try {
        return String.fromCodePoint(Number.parseInt(hex, 16))
      } catch {
        return all
      }
    })
    .replace(/&#(\d+);/g, (all, decimal) => {
      try {
        return String.fromCodePoint(Number.parseInt(decimal, 10))
      } catch {
        return all
      }
    })
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
}

function blocks(xml, localName) {
  const pattern = new RegExp(`<${NAME}${localName}\\b[^>]*>([\\s\\S]*?)<\\/${NAME}${localName}>`, 'gi')
  return [...xml.matchAll(pattern)].map(match => match[1])
}

function stripBlocks(xml, localName) {
  const pattern = new RegExp(`<${NAME}${localName}\\b[^>]*>[\\s\\S]*?<\\/${NAME}${localName}>`, 'gi')
  return xml.replace(pattern, '')
}

function firstTag(xml, localName) {
  const pattern = new RegExp(`<${NAME}${localName}\\b[^>]*>([\\s\\S]*?)<\\/${NAME}${localName}>`, 'i')
  const match = pattern.exec(xml)
  return match === null ? undefined : match[1]
}

function statusCode(text) {
  const match = /HTTP\/\d(?:\.\d)?\s+(\d{3})/.exec(text ?? '')
  return match === null ? undefined : Number(match[1])
}

function parseProps(xml) {
  const props = {}
  const resourceType = firstTag(xml, 'resourcetype') ?? ''
  props.collection = new RegExp(`<${NAME}collection(?:\\s[^>]*)?\\/?>`, 'i').test(resourceType)
  const displayName = firstTag(xml, 'displayname')
  if (displayName !== undefined) {
    const decoded = decodeXml(displayName).trim()
    if (decoded !== '') props.displayName = decoded
  }
  const length = firstTag(xml, 'getcontentlength')
  if (length !== undefined) {
    const parsed = Number.parseInt(decodeXml(length).trim(), 10)
    if (Number.isFinite(parsed) && parsed >= 0) props.bytes = parsed
  }
  const modified = firstTag(xml, 'getlastmodified')
  if (modified !== undefined) {
    const decoded = decodeXml(modified).trim()
    if (decoded !== '') props.lastModified = decoded
  }
  const contentType = firstTag(xml, 'getcontenttype')
  if (contentType !== undefined) {
    const decoded = decodeXml(contentType).trim()
    if (decoded !== '') props.contentType = decoded
  }
  const etag = firstTag(xml, 'getetag')
  if (etag !== undefined) {
    const decoded = decodeXml(etag).trim()
    if (decoded !== '') props.etag = decoded
  }
  return props
}

/**
 * Parse a WebDAV multistatus body.
 * @param {string} xml - response body.
 * @returns {Array<{ href: string, status: number, ok: boolean, props: Record<string, any> }>} resources.
 */
export function parseMultistatus(xml) {
  if (typeof xml !== 'string' || !new RegExp(`<${NAME}multistatus\\b`, 'i').test(xml)) {
    throw new WebDavError('The WebDAV server did not return a valid PROPFIND response.', { code: 'webdav/bad-response' })
  }
  const resources = []
  for (const block of blocks(xml, 'response')) {
    const direct = stripBlocks(block, 'propstat')
    const href = firstTag(direct, 'href') ?? firstTag(block, 'href')
    if (href === undefined) continue
    const directStatus = statusCode(firstTag(direct, 'status'))
    const props = {}
    let fallbackStatus
    let propStatus
    for (const propstat of blocks(block, 'propstat')) {
      const status = statusCode(firstTag(propstat, 'status'))
      if (status !== undefined && (status < 200 || status >= 300)) {
        fallbackStatus ??= status
        continue
      }
      const propXml = firstTag(propstat, 'prop')
      if (propXml === undefined) continue
      Object.assign(props, parseProps(propXml))
      propStatus ??= status
    }
    const status = directStatus ?? propStatus ?? fallbackStatus ?? 200
    resources.push({
      href: decodeXml(href).trim(),
      status,
      ok: status >= 200 && status < 300,
      props,
    })
  }
  return resources
}

function entryFor(resource, root) {
  let url
  try {
    url = new URL(resource.href, root)
  } catch {
    return undefined
  }
  const path = relativePathOf(url, root)
  if (path === undefined) return undefined
  const segments = path === '/' ? [] : path.slice(1).split('/')
  const name = resource.props.displayName ?? (segments.length > 0 ? segments[segments.length - 1] : '/')
  return {
    path,
    name,
    type: resource.props.collection ? 'directory' : 'file',
    ...(resource.props.bytes === undefined ? {} : { size: resource.props.bytes }),
    ...(resource.props.lastModified === undefined ? {} : { modified: resource.props.lastModified }),
    ...(resource.props.contentType === undefined ? {} : { contentType: resource.props.contentType }),
    ...(resource.props.etag === undefined ? {} : { etag: resource.props.etag }),
  }
}

function summarizeBody(text) {
  return text.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 300)
}

function failHttp(status, text, context) {
  const detail = summarizeBody(text)
  const suffix = detail === '' ? '' : `: ${detail}`
  if (status === 401) {
    throw new WebDavError('WebDAV authentication failed (HTTP 401). Check the username and password in Plugins > WebDAV > Configure.', { status, code: 'webdav/unauthorized' })
  }
  if (status === 403) {
    throw new WebDavError(`The WebDAV server refused access while ${context} (HTTP 403). Check the account's permissions for this path.`, { status, code: 'webdav/forbidden' })
  }
  if (status === 404) {
    throw new WebDavError(`The WebDAV path was not found while ${context} (HTTP 404).`, { status, code: 'webdav/not-found' })
  }
  if (status === 405) {
    throw new WebDavError(`The WebDAV server does not allow this operation while ${context} (HTTP 405).${suffix}`, { status, code: 'webdav/method-not-allowed' })
  }
  if (status === 409) {
    throw new WebDavError(`The parent collection is missing while ${context} (HTTP 409). Create it with mkdir first.${suffix}`, { status, code: 'webdav/conflict' })
  }
  if (status === 412) {
    throw new WebDavError(`The destination already exists while ${context} (HTTP 412). Set overwrite to true to replace it.`, { status, code: 'webdav/precondition-failed' })
  }
  if (status === 416) {
    throw new WebDavError(`The requested byte range is outside the file while ${context} (HTTP 416).`, { status, code: 'webdav/range-not-satisfiable' })
  }
  if (status === 423) {
    throw new WebDavError(`The WebDAV resource is locked while ${context} (HTTP 423). Unlock it and try again.`, { status, code: 'webdav/locked' })
  }
  if (status === 507) {
    throw new WebDavError(`The WebDAV server is out of storage while ${context} (HTTP 507).`, { status, code: 'webdav/insufficient-storage' })
  }
  throw new WebDavError(`The WebDAV server answered HTTP ${status} while ${context}.${suffix}`, { status, code: 'webdav/http-error' })
}

function abortReason(signal) {
  return signal.reason instanceof Error ? signal.reason : new WebDavError('The WebDAV request was cancelled.', { code: 'webdav/aborted' })
}

function concatChunks(chunks, length) {
  const bytes = new Uint8Array(length)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.length
  }
  return bytes
}

async function collectBytes(response, skip, want) {
  if (response.body === null) return { bytes: new Uint8Array(0), more: false }
  const reader = response.body.getReader()
  const chunks = []
  let collected = 0
  let toSkip = skip
  let more = false
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      if (value === undefined || value.length === 0) continue
      let chunk = value
      if (toSkip > 0) {
        if (chunk.length <= toSkip) {
          toSkip -= chunk.length
          continue
        }
        chunk = chunk.subarray(toSkip)
        toSkip = 0
      }
      if (collected < want) {
        const take = Math.min(want - collected, chunk.length)
        chunks.push(chunk.subarray(0, take))
        collected += take
        if (take < chunk.length) {
          more = true
          break
        }
      } else {
        more = true
        break
      }
    }
    if (more) {
      try {
        await reader.cancel()
      } catch {
        // The response is already being discarded.
      }
    }
  } finally {
    try {
      reader.releaseLock()
    } catch {
      // A released or cancelled reader cannot release its lock again.
    }
  }
  return { bytes: concatChunks(chunks, collected), more }
}

/**
 * Create a WebDAV client bound to one configured root and credential set.
 * @param {object} options - connection settings.
 * @param {string} options.url - WebDAV server URL.
 * @param {string} [options.basePath] - remote root path below the URL.
 * @param {string} [options.username] - username for HTTP Basic authentication.
 * @param {string} [options.password] - password for HTTP Basic authentication.
 * @param {number} [options.timeoutMs] - per-request timeout.
 * @param {number} [options.maxTransferBytes] - largest byte count one local upload or download may move.
 * @param {typeof fetch} [options.fetchImpl] - fetch implementation, overridable for tests.
 * @returns WebDAV operations.
 */
export function createWebDavClient(options) {
  const root = buildRootUrl(options.url, options.basePath ?? '/')
  const username = typeof options.username === 'string' ? options.username : ''
  const password = typeof options.password === 'string' ? options.password : ''
  const timeoutMs = Number.isFinite(options.timeoutMs) && options.timeoutMs > 0 ? options.timeoutMs : 30000
  const maxTransferBytes = Number.isFinite(options.maxTransferBytes) && options.maxTransferBytes > 0 ? Math.floor(options.maxTransferBytes) : 67108864
  const fetchImpl = options.fetchImpl ?? globalThis.fetch
  if (typeof fetchImpl !== 'function') {
    throw new WebDavError('No fetch implementation is available in this runtime.', { code: 'webdav/no-fetch' })
  }
  const authorization = username === '' && password === ''
    ? undefined
    : `Basic ${Buffer.from(`${username}:${password}`, 'utf8').toString('base64')}`

  function translateFailure(error, state) {
    if (state.signal?.aborted) return abortReason(state.signal)
    if (error instanceof WebDavError) return error
    if (state.timedOut) {
      return new WebDavError(`The WebDAV request to ${root.origin} timed out after ${timeoutMs} ms.`, { code: 'webdav/timeout' })
    }
    return new WebDavError(`Could not reach the WebDAV server at ${root.origin}: ${describeError(error)}`, { code: 'webdav/network', cause: error })
  }

  async function openRequest(method, segments, request = {}) {
    if (request.signal?.aborted) throw abortReason(request.signal)
    const controller = new AbortController()
    const state = { signal: request.signal, timedOut: false }
    const timer = setTimeout(() => {
      state.timedOut = true
      controller.abort()
    }, timeoutMs)
    const onAbort = () => { controller.abort() }
    if (request.signal !== undefined) request.signal.addEventListener('abort', onAbort, { once: true })
    const headers = { ...(authorization === undefined ? {} : { Authorization: authorization }), ...(request.headers ?? {}) }
    let response
    try {
      response = await fetchImpl(targetUrl(root, segments), {
        method,
        headers,
        ...(request.body === undefined ? {} : { body: request.body }),
        redirect: 'follow',
        signal: controller.signal,
      })
    } catch (error) {
      clearTimeout(timer)
      request.signal?.removeEventListener('abort', onAbort)
      throw translateFailure(error, state)
    }
    const cleanup = () => {
      clearTimeout(timer)
      request.signal?.removeEventListener('abort', onAbort)
    }
    return { response, cleanup, state }
  }

  async function requestText(method, segments, request = {}) {
    const opened = await openRequest(method, segments, request)
    try {
      const text = await opened.response.text()
      return { response: opened.response, text, state: opened.state }
    } catch (error) {
      throw translateFailure(error, opened.state)
    } finally {
      opened.cleanup()
    }
  }

  async function propfind(segments, depth, signal) {
    const path = displayPath(segments)
    const result = await requestText('PROPFIND', segments, {
      headers: { Depth: String(depth), 'Content-Type': 'application/xml; charset=utf-8' },
      body: PROPFIND_BODY,
      signal,
    })
    const status = result.response.status
    if (status !== 200 && status !== 207) failHttp(status, result.text, `listing ${path}`)
    return parseMultistatus(result.text)
  }

  async function list(segments, signal) {
    const path = displayPath(segments)
    const resources = await propfind(segments, 1, signal)
    const good = resources.filter(resource => resource.ok)
    if (good.length === 0) {
      const bad = resources.find(resource => !resource.ok)
      if (bad !== undefined) failHttp(bad.status, '', `listing ${path}`)
      throw new WebDavError(`The WebDAV server returned no readable entries for ${path}.`, { code: 'webdav/bad-response' })
    }
    const entries = []
    for (const resource of good) {
      const entry = entryFor(resource, root)
      if (entry !== undefined && entry.path !== path) entries.push(entry)
    }
    entries.sort((left, right) => {
      if (left.type !== right.type) return left.type === 'directory' ? -1 : 1
      return left.name.localeCompare(right.name, undefined, { numeric: true, sensitivity: 'base' })
    })
    const totalEntries = entries.length
    return {
      path,
      entries: entries.slice(0, MAX_LIST_ENTRIES),
      totalEntries,
      truncated: totalEntries > MAX_LIST_ENTRIES,
    }
  }

  async function stat(segments, signal) {
    const path = displayPath(segments)
    const resources = await propfind(segments, 0, signal)
    const good = resources.find(resource => resource.ok)
    if (good === undefined) {
      const bad = resources.find(resource => !resource.ok)
      if (bad !== undefined) failHttp(bad.status, '', `inspecting ${path}`)
      throw new WebDavError(`The WebDAV server returned no properties for ${path}.`, { code: 'webdav/bad-response' })
    }
    const entry = entryFor(good, root)
    if (entry === undefined) {
      throw new WebDavError(`The WebDAV server returned "${good.href}", which is outside the configured root ${root.href}.`, { code: 'webdav/outside-root' })
    }
    return entry
  }

  async function upload(segments, bytes, contentType, signal) {
    const path = displayPath(segments)
    const data = bytes instanceof Uint8Array ? bytes : Buffer.from(bytes)
    const result = await requestText('PUT', segments, {
      headers: { 'Content-Type': contentType ?? 'application/octet-stream' },
      body: data,
      signal,
    })
    const status = result.response.status
    if (status !== 200 && status !== 201 && status !== 204) failHttp(status, result.text, `uploading ${path}`)
    return { path, status, bytes: data.byteLength }
  }

  async function download(segments, signal) {
    const path = displayPath(segments)
    const opened = await openRequest('GET', segments, { signal })
    try {
      const response = opened.response
      if (response.status !== 200 && response.status !== 206) {
        const errorText = await response.text().catch(() => '')
        failHttp(response.status, errorText, `downloading ${path}`)
      }
      const collected = await collectBytes(response, 0, maxTransferBytes)
      if (collected.more) {
        throw new WebDavError(
          `The file ${path} exceeds the maximum transfer size of ${maxTransferBytes} bytes. Raise "Maximum transfer size" in Plugins > WebDAV > Configure, or download a smaller file.`,
          { code: 'webdav/too-large' },
        )
      }
      const contentType = response.headers.get('content-type') ?? ''
      return {
        path,
        status: response.status,
        bytes: collected.bytes,
        size: collected.bytes.length,
        ...(contentType === '' ? {} : { contentType }),
      }
    } catch (error) {
      throw translateFailure(error, opened.state)
    } finally {
      opened.cleanup()
    }
  }

  async function mkdir(segments, signal) {
    const path = displayPath(segments)
    const result = await requestText('MKCOL', segments, { signal })
    const status = result.response.status
    if (status !== 200 && status !== 201 && status !== 204) {
      if (status === 405) {
        throw new WebDavError(`Could not create ${path}: the path already exists or the server does not allow MKCOL (HTTP 405).`, { status, code: 'webdav/method-not-allowed' })
      }
      failHttp(status, result.text, `creating ${path}`)
    }
    return { path, status }
  }

  async function remove(segments, signal) {
    const path = displayPath(segments)
    const result = await requestText('DELETE', segments, { signal })
    const status = result.response.status
    if (status !== 200 && status !== 202 && status !== 204) failHttp(status, result.text, `deleting ${path}`)
    return { path, status }
  }

  async function move(segments, destination, request = {}) {
    const path = displayPath(segments)
    const destinationPath = displayPath(destination)
    const destinationUrl = targetUrl(root, destination)
    const result = await requestText('MOVE', segments, {
      headers: { Destination: destinationUrl.href, Overwrite: request.overwrite === false ? 'F' : 'T' },
      signal: request.signal,
    })
    const status = result.response.status
    if (status !== 200 && status !== 201 && status !== 204) failHttp(status, result.text, `moving ${path} to ${destinationPath}`)
    return { path, destination: destinationPath, status }
  }

  return { root, list, stat, upload, download, mkdir, remove, move }
}
