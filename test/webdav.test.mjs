import test from 'node:test'
import assert from 'node:assert/strict'
import {
  WebDavError,
  buildRootUrl,
  createWebDavClient,
  displayPath,
  normalizeRequestPath,
  parseMultistatus,
} from '../webdav.js'
import { createMockWebDavServer } from './mock-webdav-server.mjs'

const USERNAME = 'tester'
const PASSWORD = 'secret'

async function withServer(run) {
  const mock = createMockWebDavServer({ username: USERNAME, password: PASSWORD, quiet: true })
  mock.mkdirp('/base/docs')
  mock.putFile('/base/hello.txt', 'hello world')
  mock.putFile('/base/empty.txt', '')
  mock.putFile('/base/docs/nested.txt', 'nested')
  mock.putFile('/base/bin.dat', Buffer.from([0, 1, 2, 255]), 'application/octet-stream')
  const url = await mock.start(0)
  const client = createWebDavClient({
    url,
    basePath: '/base',
    username: USERNAME,
    password: PASSWORD,
    timeoutMs: 5000,
  })
  try {
    await run({ mock, url, client })
  } finally {
    await mock.close()
  }
}

test('root URL and root path combine below the server URL', () => {
  assert.equal(
    buildRootUrl('https://dav.example.com/remote.php/dav/files/me', '/team').href,
    'https://dav.example.com/remote.php/dav/files/me/team/',
  )
  assert.equal(
    buildRootUrl('https://dav.example.com/remote.php/dav/files/me/', '/').href,
    'https://dav.example.com/remote.php/dav/files/me/',
  )
  assert.equal(
    buildRootUrl('https://dav.example.com', '/my files').href,
    'https://dav.example.com/my%20files/',
  )
})

test('invalid configuration and traversal paths are rejected', () => {
  assert.throws(() => buildRootUrl('', '/'), error => error instanceof WebDavError && error.code === 'webdav/invalid-config')
  assert.throws(() => buildRootUrl('ftp://example.com/dav', '/'), /http:\/\/ or https:\/\//)
  assert.throws(() => buildRootUrl('https://user:pass@example.com/dav', '/'), /username or password/)
  assert.throws(() => buildRootUrl('https://example.com/dav?x=1', '/'), /query string or fragment/)
  assert.throws(() => buildRootUrl('https://example.com/dav', 'team'), /start with "\/"/)
  assert.throws(() => buildRootUrl('https://example.com/dav', '/a/../b'), /"\." or "\.\."/)
  assert.throws(() => normalizeRequestPath('../secret'), /"\." or "\.\."/)
  assert.throws(() => normalizeRequestPath('a/./b'), /"\." or "\.\."/)
  assert.throws(() => normalizeRequestPath('a\\b'), /forward slashes/)
  assert.deepEqual(normalizeRequestPath('/docs/a%20b.txt'), ['docs', 'a%20b.txt'])
  assert.equal(displayPath(['docs', 'a%20b.txt']), '/docs/a%20b.txt')
})

test('multistatus parsing handles namespaces, encodings, and property errors', () => {
  const xml = `<?xml version="1.0"?>
    <D:multistatus xmlns:D="DAV:">
      <D:response>
        <D:href>/base/</D:href>
        <D:propstat><D:prop><D:displayname>base</D:displayname><D:resourcetype><D:collection/></D:resourcetype><D:getlastmodified>Mon, 01 Jan 2024 00:00:00 GMT</D:getlastmodified></D:prop><D:status>HTTP/1.1 200 OK</D:status></D:propstat>
      </D:response>
      <D:response>
        <D:href>/base/a%20file.txt</D:href>
        <D:propstat><D:prop><D:displayname>a &amp; file.txt</D:displayname><D:resourcetype/><D:getcontentlength>12</D:getcontentlength><D:getcontenttype>text/plain</D:getcontenttype><D:getetag>"abc"</D:getetag></D:prop><D:status>HTTP/1.1 200 OK</D:status></D:propstat>
        <D:propstat><D:prop><D:getcontentlanguage/></D:prop><D:status>HTTP/1.1 404 Not Found</D:status></D:propstat>
      </D:response>
      <D:response>
        <D:href>/base/missing.txt</D:href>
        <D:status>HTTP/1.1 404 Not Found</D:status>
      </D:response>
    </D:multistatus>`
  const resources = parseMultistatus(xml)
  assert.equal(resources.length, 3)
  assert.equal(resources[0].ok, true)
  assert.equal(resources[0].props.collection, true)
  assert.equal(resources[1].href, '/base/a%20file.txt')
  assert.equal(resources[1].props.displayName, 'a & file.txt')
  assert.equal(resources[1].props.bytes, 12)
  assert.equal(resources[1].props.etag, '"abc"')
  assert.equal(resources[2].ok, false)
  assert.equal(resources[2].status, 404)
  assert.throws(() => parseMultistatus('<html>not propfind</html>'), error => error instanceof WebDavError && error.code === 'webdav/bad-response')
})

test('list, stat, upload, download, mkdir, move, and delete against a WebDAV server', async () => {
  await withServer(async ({ client }) => {
    const listing = await client.list([], undefined)
    assert.equal(listing.path, '/')
    assert.deepEqual(listing.entries.map(entry => entry.path), ['/docs', '/bin.dat', '/empty.txt', '/hello.txt'])
    assert.equal(listing.entries.find(entry => entry.path === '/docs').type, 'directory')
    assert.equal(listing.entries.find(entry => entry.path === '/hello.txt').size, 11)
    assert.equal(listing.truncated, false)

    const directory = await client.stat(normalizeRequestPath('docs'), undefined)
    assert.equal(directory.type, 'directory')
    const file = await client.stat(normalizeRequestPath('/hello.txt'), undefined)
    assert.equal(file.type, 'file')
    assert.equal(file.size, 11)
    assert.match(file.modified ?? '', /GMT/)

    const empty = await client.download(['empty.txt'], undefined)
    assert.equal(empty.size, 0)
    assert.equal(empty.bytes.length, 0)

    const binary = await client.download(['bin.dat'], undefined)
    assert.deepEqual(Array.from(binary.bytes), [0, 1, 2, 255])

    const created = await client.upload(['new.txt'], Buffer.from('new content'), 'text/plain', undefined)
    assert.equal(created.status, 201)
    assert.equal(created.bytes, 11)
    const roundTrip = await client.download(['new.txt'], undefined)
    assert.equal(Buffer.from(roundTrip.bytes).toString('utf8'), 'new content')

    const overwritten = await client.upload(['new.txt'], Buffer.from('bin'), 'application/octet-stream', undefined)
    assert.equal(overwritten.status, 204)
    const decoded = await client.download(['new.txt'], undefined)
    assert.equal(Buffer.from(decoded.bytes).toString('utf8'), 'bin')

    const made = await client.mkdir(['created'], undefined)
    assert.equal(made.status, 201)
    await assert.rejects(client.mkdir(['created'], undefined), error => error instanceof WebDavError && error.status === 405)
    await assert.rejects(
      client.upload(['missing', 'file.txt'], Buffer.from('x'), 'text/plain', undefined),
      error => error instanceof WebDavError && error.status === 409,
    )

    const moved = await client.move(['new.txt'], ['created', 'moved space.txt'], { overwrite: true })
    assert.equal(moved.status, 201)
    assert.equal(moved.destination, '/created/moved space.txt')
    const movedContent = await client.download(['created', 'moved space.txt'], undefined)
    assert.equal(Buffer.from(movedContent.bytes).toString('utf8'), 'bin')

    await client.upload(['created', 'again.txt'], Buffer.from('again'), 'text/plain', undefined)
    await client.upload(['repeat.txt'], Buffer.from('one'), 'text/plain', undefined)
    await assert.rejects(
      client.move(['repeat.txt'], ['created', 'again.txt'], { overwrite: false }),
      error => error instanceof WebDavError && error.status === 412,
    )

    await client.remove(['created'], undefined)
    const afterDelete = await client.list([], undefined)
    assert.equal(afterDelete.entries.some(entry => entry.path === '/created'), false)
    await assert.rejects(client.stat(['created'], undefined), error => error instanceof WebDavError && error.status === 404)
  })
})

test('HTTP Basic auth failures and server root escaping are reported', async () => {
  await withServer(async ({ client, url }) => {
    const wrong = createWebDavClient({ url, basePath: '/base', username: USERNAME, password: 'wrong' })
    await assert.rejects(wrong.list([], undefined), error => error instanceof WebDavError && error.status === 401 && error.code === 'webdav/unauthorized')
    await assert.rejects(wrong.stat(['hello.txt'], undefined), error => error instanceof WebDavError && error.status === 401)

    const anonymous = createWebDavClient({ url, basePath: '/base' })
    await assert.rejects(anonymous.list([], undefined), error => error instanceof WebDavError && error.status === 401)

    const elsewhere = createWebDavClient({ url, basePath: '/other', username: USERNAME, password: PASSWORD })
    await assert.rejects(elsewhere.stat(['hello.txt'], undefined), error => error instanceof WebDavError && error.status === 404)
  })
})

test('a password without a username is sent as Basic auth with an empty username', async () => {
  const mock = createMockWebDavServer({ username: '', password: 'token', quiet: true })
  mock.putFile('/file.txt', 'ok')
  const url = await mock.start(0)
  try {
    const client = createWebDavClient({ url, basePath: '/', username: '', password: 'token' })
    const listing = await client.list([], undefined)
    assert.deepEqual(listing.entries.map(entry => entry.path), ['/file.txt'])
    const wrong = createWebDavClient({ url, basePath: '/', username: '', password: 'wrong' })
    await assert.rejects(wrong.list([], undefined), error => error instanceof WebDavError && error.status === 401)
  } finally {
    await mock.close()
  }
})

test('upload and download transfer raw bytes and enforce the transfer cap', async () => {
  await withServer(async ({ client, mock, url }) => {
    const payload = Buffer.from([0, 1, 2, 3, 4, 5, 6, 255])
    const uploaded = await client.upload(['uploaded.bin'], payload, 'application/octet-stream', undefined)
    assert.equal(uploaded.status, 201)
    assert.equal(uploaded.bytes, payload.length)
    assert.equal(mock.state.get('/base/uploaded.bin').contentType, 'application/octet-stream')
    assert.equal((await client.stat(['uploaded.bin'], undefined)).size, payload.length)

    const downloaded = await client.download(['uploaded.bin'], undefined)
    assert.deepEqual(Array.from(downloaded.bytes), Array.from(payload))
    assert.equal(downloaded.size, payload.length)
    assert.equal(downloaded.contentType, 'application/octet-stream')

    const limited = createWebDavClient({
      url,
      basePath: '/base',
      username: USERNAME,
      password: PASSWORD,
      maxTransferBytes: 4,
    })
    await assert.rejects(
      limited.download(['uploaded.bin'], undefined),
      error => error instanceof WebDavError && error.code === 'webdav/too-large',
    )
    await assert.rejects(
      client.download(['missing.bin'], undefined),
      error => error instanceof WebDavError && error.status === 404,
    )
  })
})

test('request timeout aborts and is reported as a timeout', async () => {
  const fetchImpl = (_url, init) => new Promise((_resolve, reject) => {
    init.signal.addEventListener('abort', () => reject(init.signal.reason ?? Object.assign(new Error('aborted'), { name: 'AbortError' })), { once: true })
  })
  const client = createWebDavClient({ url: 'http://example.invalid/', timeoutMs: 20, fetchImpl })
  await assert.rejects(client.list([], undefined), error => error instanceof WebDavError && error.code === 'webdav/timeout' && /timed out/.test(error.message))
})

test('a caller abort is propagated rather than reported as a timeout', async () => {
  const fetchImpl = (_url, init) => new Promise((_resolve, reject) => {
    init.signal.addEventListener('abort', () => reject(init.signal.reason ?? Object.assign(new Error('aborted'), { name: 'AbortError' })), { once: true })
  })
  const client = createWebDavClient({ url: 'http://example.invalid/', timeoutMs: 5000, fetchImpl })
  const controller = new AbortController()
  controller.abort(new Error('caller stopped'))
  await assert.rejects(client.list([], controller.signal), /caller stopped/)
})
