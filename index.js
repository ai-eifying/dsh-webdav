/**
 * Host half of the dsh-webdav bundle: one model-facing `webdav` tool over the
 * configured server. Configuration is supplied by the bundle's row and edited
 * by the companion browser page; the password lives in the credential store.
 */
import z from '@deepseek-ai/schemastery'
import {
  WebDavError,
  createWebDavClient,
  displayPath,
  normalizeRequestPath,
} from './webdav.js'

/** Name shown in loader diagnostics. */
export const name = 'webdav'

/** The WebDAV tool only needs the tool registry; settings and credentials are optional. */
export const inject = ['tools']

/** Credential reference that stores the WebDAV password from the configuration page. */
export const WEBDAV_PASSWORD_REF = 'DSH_WEBDAV_PASSWORD'

const PASSWORD_REF = WEBDAV_PASSWORD_REF

const WRITE_ACTIONS = new Set(['upload', 'mkdir', 'delete', 'move'])
const NON_ROOT_ACTIONS = new Set(['download', 'upload', 'mkdir', 'delete', 'move'])
const ACTIONS = ['list', 'stat', 'download', 'upload', 'mkdir', 'delete', 'move']
const ARG_KEYS = new Set(['action', 'path', 'destination', 'localPath', 'overwrite'])

/**
 * Live plugin configuration. Every field is volatile so the configuration page
 * can edit it without restarting the plugin and each tool call sees new values.
 */
export const Config = z.object({
  url: z.string().default('').volatile(),
  username: z.string().default('').volatile(),
  basePath: z.string().default('/').volatile(),
  allowWrite: z.boolean().default(false).volatile(),
  timeoutMs: z.number().min(1000).max(120000).default(30000).volatile(),
  maxTransferBytes: z.number().min(1).max(268435456).default(67108864).volatile(),
})

const ENTRY_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    path: { type: 'string' },
    name: { type: 'string' },
    type: { type: 'string', enum: ['file', 'directory'] },
    size: { type: 'integer' },
    modified: { type: 'string' },
    contentType: { type: 'string' },
    etag: { type: 'string' },
  },
  required: ['path', 'name', 'type'],
}

const OUTPUT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    action: { type: 'string' },
    path: { type: 'string' },
    message: { type: 'string' },
    status: { type: 'integer' },
    entries: { type: 'array', items: ENTRY_SCHEMA },
    entry: ENTRY_SCHEMA,
    truncated: { type: 'boolean' },
    totalEntries: { type: 'integer' },
    size: { type: 'integer' },
    contentType: { type: 'string' },
    destination: { type: 'string' },
    localPath: { type: 'string' },
  },
  required: ['action', 'path', 'message'],
}

const PARAMETERS_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    action: {
      type: 'string',
      enum: ACTIONS,
      description: 'Operation to perform. Use list for directory contents, stat for one path, download/upload for direct local-file transfer, mkdir to create a folder, delete to remove a path, and move to rename or move it.',
    },
    path: {
      type: 'string',
      description: 'Path relative to the configured WebDAV root, such as "docs/report.txt". Use "/" for the root.',
    },
    destination: {
      type: 'string',
      description: 'Target path for move; required for that action and must be below the configured root.',
    },
    localPath: {
      type: 'string',
      description: 'For download: local file to save; omitted saves the file in the session working directory under the remote file name. For upload: required local source file. Relative paths resolve from the session working directory.',
    },
    overwrite: {
      type: 'boolean',
      description: 'For move: replace an existing remote destination when true (default true). For download: replace an existing local file when true (default false).',
    },
  },
  required: ['action', 'path'],
}

function invalidArgs(message) {
  return new Error(`invalid arguments: ${message}`)
}

function readArgs(input) {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    throw invalidArgs('arguments must be an object')
  }
  for (const key of Object.keys(input)) {
    if (!ARG_KEYS.has(key)) throw invalidArgs(`unknown argument "${key}"`)
  }
  const { action, path, destination, localPath, overwrite } = input
  if (typeof action !== 'string' || !ACTIONS.includes(action)) {
    throw invalidArgs(`action must be one of ${ACTIONS.join(', ')}`)
  }
  if (typeof path !== 'string') throw invalidArgs('path must be a string')
  if (destination !== undefined && typeof destination !== 'string') throw invalidArgs('destination must be a string')
  if (localPath !== undefined && typeof localPath !== 'string') throw invalidArgs('localPath must be a string')
  if (overwrite !== undefined && typeof overwrite !== 'boolean') throw invalidArgs('overwrite must be a boolean')
  if (action === 'move' && (typeof destination !== 'string' || destination.trim() === '')) {
    throw invalidArgs('destination is required for the move action')
  }
  if (action === 'upload' && (typeof localPath !== 'string' || localPath.trim() === '')) {
    throw invalidArgs('localPath is required for the upload action')
  }
  if ((action === 'upload' || action === 'download') && (path.trim() === '' || path.trim().endsWith('/'))) {
    throw invalidArgs('path must name a file for the upload and download actions')
  }
  return input
}

function describeEntry(entry) {
  const details = []
  if (entry.size !== undefined) details.push(`${entry.size} bytes`)
  if (entry.modified !== undefined) details.push(`modified ${entry.modified}`)
  if (entry.contentType !== undefined) details.push(entry.contentType)
  if (entry.etag !== undefined) details.push(`etag ${entry.etag}`)
  const suffix = details.length === 0 ? '' : ` (${details.join('; ')})`
  return `${entry.type === 'directory' ? 'Directory' : 'File'} ${entry.path}${suffix}.`
}

function renderResult(_args, value) {
  const lines = [value.message]
  if (value.action === 'list') {
    for (const entry of value.entries ?? []) {
      const details = []
      if (entry.size !== undefined) details.push(`${entry.size} bytes`)
      if (entry.modified !== undefined) details.push(entry.modified)
      const suffix = details.length === 0 ? '' : ` — ${details.join(', ')}`
      lines.push(`${entry.type === 'directory' ? 'dir ' : 'file'} ${entry.path}${suffix}`)
    }
    if ((value.entries ?? []).length === 0) lines.push('(no entries)')
    if (value.truncated === true) {
      lines.push(`(Showing the first ${value.entries.length} of ${value.totalEntries} entries.)`)
    }
  }
  return [{ type: 'text', text: lines.join('\n') }]
}

function errorMessage(error) {
  if (error instanceof Error) {
    const cause = error.cause
    return cause instanceof Error && cause.message ? `${error.message} (${cause.message})` : error.message
  }
  return String(error)
}

export function apply(ctx, config) {
  // The bundle's browser half owns the dedicated Plugins page for this row.
  ctx.inject(['settings'], (child) => {
    child.effect(() => child.settings.configure({ auto: false }, ctx.fiber))
  })

  async function readPassword() {
    const credentials = ctx.get('credentials')
    if (credentials === undefined) return ''
    try {
      const hit = await credentials.resolve(PASSWORD_REF)
      return hit?.value ?? ''
    } catch (error) {
      throw new WebDavError(`Could not read the WebDAV password from the credential store: ${errorMessage(error)}`, { code: 'webdav/credentials' })
    }
  }

  async function settings() {
    const username = config.username.get()
    const transfer = config.maxTransferBytes.get()
    const values = {
      url: config.url.get(),
      username,
      basePath: config.basePath.get(),
      allowWrite: config.allowWrite.get() === true,
      timeoutMs: config.timeoutMs.get(),
      maxTransferBytes: Number.isFinite(transfer) && transfer > 0 ? Math.floor(transfer) : 67108864,
    }
    const password = await readPassword()
    return { ...values, password }
  }

  function filesystem() {
    const fs = ctx.get('fs')
    if (fs === undefined) {
      throw new WebDavError('Local file access is not available in this profile because the filesystem service is missing.', { code: 'webdav/no-fs' })
    }
    return fs
  }

  async function resolveLocal(fs, localPath, exec) {
    const workingDirectory = ctx.get('workingDirectory')
    let cwd
    if (exec.agent !== undefined && workingDirectory !== undefined) {
      cwd = await workingDirectory.ensure(exec.agent, exec.signal)
    }
    return fs.resolve(localPath, { ...(cwd === undefined ? {} : { cwd }), signal: exec.signal })
  }

  function filePolicy(exec) {
    const policy = ctx.get('sandboxPolicy')
    if (policy === undefined) return undefined
    return policy.resolve({ ...(exec.agent === undefined ? {} : { session: exec.agent.session }) })
  }

  const tool = {
    name: 'webdav',
    host: 'independent',
    description:
      'Access the WebDAV server configured for this profile. Actions: list a directory (non-recursive), stat one path, download a remote file to local storage, upload a local file, create a directory, delete a file or directory, and move/rename a path. '
      + 'Paths are relative to the configured remote root; "/" means that root. Modifying actions require "Allow changes" to be enabled in the WebDAV plugin configuration. '
      + 'Delete on a directory removes its contents, and move replaces an existing destination unless overwrite is false. '
      + 'download and upload transfer raw bytes through the host filesystem: download writes the remote file to localPath, or to the remote file name in the session working directory when localPath is omitted, and refuses to overwrite an existing local file unless overwrite is true; upload requires localPath. '
      + 'The configured root itself cannot be downloaded, uploaded, created, deleted, or moved.',
    parameters: PARAMETERS_SCHEMA,
    output: { schema: OUTPUT_SCHEMA, render: renderResult },
    async execute(args, exec) {
      args = readArgs(args)
      const segments = normalizeRequestPath(args.path)
      const path = displayPath(segments)
      if (segments.length === 0 && NON_ROOT_ACTIONS.has(args.action)) {
        throw invalidArgs(`the ${args.action} action requires a path below the configured WebDAV root`)
      }

      const values = await settings()
      if (WRITE_ACTIONS.has(args.action) && !values.allowWrite) {
        throw new WebDavError('WebDAV changes are disabled. Turn on "Allow changes" in Plugins > WebDAV > Configure to upload, create, delete, or move files.', { code: 'webdav/read-only' })
      }

      const client = createWebDavClient({
        url: values.url,
        basePath: values.basePath,
        username: values.username,
        password: values.password,
        timeoutMs: values.timeoutMs,
        maxTransferBytes: values.maxTransferBytes,
      })
      const signal = exec.signal

      if (args.action === 'list') {
        const result = await client.list(segments, signal)
        const message = result.entries.length === 0
          ? `No entries in ${result.path}.`
          : result.truncated
            ? `Listed the first ${result.entries.length} of ${result.totalEntries} entries in ${result.path}.`
            : `Listed ${result.totalEntries} entries in ${result.path}.`
        return {
          action: args.action,
          path: result.path,
          message,
          entries: result.entries,
          totalEntries: result.totalEntries,
          truncated: result.truncated,
        }
      }

      if (args.action === 'stat') {
        const entry = await client.stat(segments, signal)
        return { action: args.action, path, message: describeEntry(entry), entry }
      }

      if (args.action === 'upload') {
        const fs = filesystem()
        const target = await resolveLocal(fs, args.localPath, exec)
        const info = await fs.stat(target, exec.signal)
        if (info === undefined) {
          throw new WebDavError(`Local file not found: ${target.displayPath}`, { code: 'webdav/local-not-found' })
        }
        if (info.type !== 'file') {
          throw new WebDavError(`Local path is not a regular file: ${target.displayPath}`, { code: 'webdav/local-not-file' })
        }
        let bytes
        try {
          bytes = await fs.readBytes(target, exec.signal, values.maxTransferBytes)
        } catch (error) {
          if (error instanceof Error && error.code === 'FS_TOO_LARGE') {
            throw new WebDavError(`The local file ${target.displayPath} exceeds the maximum transfer size of ${values.maxTransferBytes} bytes. Raise "Maximum transfer size" in Plugins > WebDAV > Configure.`, { code: 'webdav/too-large' })
          }
          throw error
        }
        const result = await client.upload(segments, bytes, 'application/octet-stream', signal)
        return {
          action: args.action,
          path,
          localPath: target.displayPath,
          message: `Uploaded ${target.displayPath} (${result.bytes} bytes) to ${path} (HTTP ${result.status}).`,
          status: result.status,
          size: result.bytes,
        }
      }

      if (args.action === 'download') {
        const fs = filesystem()
        const requested = typeof args.localPath === 'string' && args.localPath.trim() !== ''
          ? args.localPath
          : segments[segments.length - 1]
        const target = await resolveLocal(fs, requested, exec)
        const existing = await fs.stat(target, exec.signal)
        if (existing !== undefined) {
          if (existing.type !== 'file') {
            throw new WebDavError(`Local destination is not a file: ${target.displayPath}`, { code: 'webdav/local-not-file' })
          }
          if (args.overwrite !== true) {
            throw new WebDavError(`Local file already exists: ${target.displayPath}. Set overwrite to true to replace it.`, { code: 'webdav/local-exists' })
          }
        }
        const result = await client.download(segments, signal)
        await fs.writeBytes(target, result.bytes, undefined, exec.signal, filePolicy(exec))
        return {
          action: args.action,
          path,
          localPath: target.displayPath,
          message: `Downloaded ${path} (${result.size} bytes) to ${target.displayPath}.`,
          ...(result.contentType === undefined ? {} : { contentType: result.contentType }),
          status: result.status,
          size: result.size,
        }
      }

      if (args.action === 'mkdir') {
        const result = await client.mkdir(segments, signal)
        return { action: args.action, path, message: `Created directory ${path} (HTTP ${result.status}).`, status: result.status }
      }

      if (args.action === 'delete') {
        const result = await client.remove(segments, signal)
        return { action: args.action, path, message: `Deleted ${path} (HTTP ${result.status}).`, status: result.status }
      }

      const destination = normalizeRequestPath(args.destination)
      if (destination.length === 0) {
        throw invalidArgs('destination must be a path below the configured WebDAV root')
      }
      const result = await client.move(segments, destination, {
        signal,
        overwrite: args.overwrite !== false,
      })
      return {
        action: args.action,
        path,
        destination: result.destination,
        message: `Moved ${path} to ${result.destination} (HTTP ${result.status}).`,
        status: result.status,
      }
    },
  }

  ctx.tools.register(tool)
}
