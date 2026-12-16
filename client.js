window.__ModuleLoader__.load({
  id: '@local/dsh-webdav',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const NS = 'dsh-webdav'
    const PASSWORD_REF = 'DSH_WEBDAV_PASSWORD'
    const ROW_KEY = '@local/dsh-webdav#webdav'

    const CSS = `
.dsh-webdav-page { display: flex; flex-direction: column; min-width: 0; }
.dsh-webdav-notice { margin: 0 0 12px; font-size: 12px; line-height: 1.5; color: var(--dsw-alias-label-secondary); }
.dsh-webdav-warning { margin: -6px 0 12px; font-size: 12px; line-height: 1.5; color: var(--dsw-alias-state-warn-primary); }
.dsh-webdav-field { display: flex; flex-direction: column; gap: 6px; padding: 12px 0; }
.dsh-webdav-field + .dsh-webdav-field { border-top: 0.5px solid var(--dsw-alias-border-l2); }
.dsh-webdav-label { font-size: 13px; font-weight: 500; line-height: 1.5; color: var(--dsw-alias-label-primary); }
.dsh-webdav-head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.dsh-webdav-head .dsh-webdav-label { flex: 0 1 auto; min-width: 0; }
.dsh-webdav-badge { display: inline-flex; align-items: center; padding: 1px 8px; border-radius: 999px; background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); font-size: 11px; line-height: 18px; }
.dsh-webdav-clear { margin-left: auto; appearance: none; border: 0; background: transparent; padding: 0; font: inherit; font-size: 12px; line-height: 1.5; color: var(--dsw-alias-label-secondary); cursor: pointer; text-decoration: underline; text-underline-offset: 2px; }
.dsh-webdav-clear:hover:not(:disabled) { color: var(--dsw-alias-label-primary); }
.dsh-webdav-clear:disabled { opacity: 0.4; cursor: default; }
.dsh-webdav-clear:focus-visible { outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-brand-primary)); outline-offset: 2px; border-radius: 4px; }
.dsh-webdav-input { box-sizing: border-box; width: 100%; height: 34px; padding: 0 12px; border: 0.5px solid var(--dsw-alias-border-l4, var(--dsw-alias-border-l2)); border-radius: var(--dsw-radius-md, 8px); background: var(--dsw-alias-bg-layer-3, var(--dsw-alias-bg-layer-1)); font: inherit; font-size: 13px; line-height: 1.5; color: var(--dsw-alias-label-primary); }
.dsh-webdav-input::placeholder { color: var(--dsw-alias-label-tertiary, var(--dsw-alias-label-secondary)); opacity: 0.8; }
.dsh-webdav-input:focus-visible { outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-brand-primary)); outline-offset: 1px; border-color: var(--dsw-alias-state-business-primary, var(--dsw-alias-brand-primary)); }
.dsh-webdav-input:disabled { color: var(--dsw-alias-label-tertiary, var(--dsw-alias-label-secondary)); opacity: 0.7; cursor: default; }
.dsh-webdav-input[aria-invalid='true'] { border-color: var(--dsw-alias-state-error-primary); }
.dsh-webdav-hint { margin: 0; font-size: 12px; line-height: 1.5; color: var(--dsw-alias-label-tertiary, var(--dsw-alias-label-secondary)); }
.dsh-webdav-error { margin: 0; font-size: 12px; line-height: 1.5; color: var(--dsw-alias-state-error-primary); }
.dsh-webdav-switch-row { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
.dsh-webdav-switch { box-sizing: border-box; position: relative; flex: 0 0 auto; width: 36px; height: 20px; padding: 2px; border: 0; border-radius: 999px; background: var(--dsw-alias-border-l3, var(--dsw-alias-border-l2)); cursor: pointer; }
.dsh-webdav-switch[aria-checked='true'] { background: var(--dsw-alias-brand-primary); }
.dsh-webdav-switch:disabled { cursor: default; opacity: 0.5; }
.dsh-webdav-switch:focus-visible { outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-brand-primary)); outline-offset: 2px; }
.dsh-webdav-thumb { display: block; width: 16px; height: 16px; border-radius: 50%; background: var(--dsw-alias-label-primary-foreground, var(--dsw-alias-bg-base)); transition: transform 120ms ease; }
.dsh-webdav-switch[aria-checked='false'] .dsh-webdav-thumb { background: var(--dsw-alias-switch-thumb, var(--dsw-alias-label-primary-foreground, var(--dsw-alias-bg-base))); }
.dsh-webdav-switch[aria-checked='true'] .dsh-webdav-thumb { transform: translateX(16px); }
.dsh-webdav-footer { display: flex; align-items: center; justify-content: flex-end; gap: 12px; padding-top: 16px; }
.dsh-webdav-message { flex: 1; min-width: 0; margin: 0; font-size: 12px; line-height: 1.5; }
.dsh-webdav-message.is-error { color: var(--dsw-alias-state-error-primary); }
.dsh-webdav-message.is-success { color: var(--dsw-alias-state-success-primary); }
.dsh-webdav-save { appearance: none; border: 1px solid transparent; border-radius: var(--dsw-radius-md, 8px); padding: 5px 14px; font: inherit; font-size: 13px; line-height: 1.5; cursor: pointer; background: var(--dsw-alias-label-primary); color: var(--dsw-alias-bg-layer-3, var(--dsw-alias-bg-layer-1)); white-space: nowrap; }
.dsh-webdav-save:hover:not(:disabled) { opacity: 0.88; }
.dsh-webdav-save:disabled { opacity: 0.4; cursor: default; }
.dsh-webdav-save:focus-visible { outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-brand-primary)); outline-offset: 1px; }
@media (max-width: 480px) { .dsh-webdav-footer { flex-wrap: wrap; } .dsh-webdav-save { margin-left: auto; } }
`

    const en = {
      summary: 'Configure the WebDAV server, credentials, root path, and write access.',
      loading: 'Loading configuration…',
      unavailable: 'Configuration is not available for this entry.',
      readOnly: 'This configuration is read-only in the current profile.',
      externalChange: 'The configuration changed elsewhere. Your unsaved edits are kept and will overwrite those fields when you save.',
      urlLabel: 'Server URL',
      urlHint: 'WebDAV endpoint, for example https://dav.example.com/remote.php/dav/files/me/.',
      urlInvalid: 'Enter an http:// or https:// server URL.',
      urlCredentialsInvalid: 'Remove the username, password, query, and fragment from the server URL; use the fields below.',
      usernameLabel: 'Username',
      usernameHint: 'Used for HTTP Basic authentication. Leave both username and password empty for anonymous access.',
      passwordLabel: 'Password',
      passwordHint: 'Stored in the credential store as DSH_WEBDAV_PASSWORD, not in plugin config. Leave blank to keep the current password. Clearing a saved password also takes effect only when you save.',
      passwordConfigured: 'Configured',
      passwordNotConfigured: 'Not set',
      passwordChecking: 'Checking…',
      passwordUnknown: 'Unknown',
      passwordWillClear: 'Will be cleared on save',
      passwordDescribeFailed: 'Could not read the password status: {message}',
      clearSavedPassword: 'Clear saved password',
      keepSavedPassword: 'Keep saved password',
      passwordReadOnly: 'The password credential is read-only in this profile.',
      rootLabel: 'Remote root path',
      rootHint: 'Restrict the tool to this folder below the server URL. Use / for the whole server URL.',
      rootInvalid: 'Enter an absolute path such as /team, with no ., .., query, or fragment.',
      allowWriteLabel: 'Allow changes',
      allowWriteHint: 'When off, the webdav tool can only list, inspect, and read files.',
      timeoutLabel: 'Request timeout (ms)',
      timeoutHint: 'Whole number from 1000 to 120000.',
      timeoutInvalid: 'Enter a whole number from 1000 to 120000.',
      maxTransferLabel: 'Maximum transfer size (bytes)',
      maxTransferHint: 'Whole number from 1 to 268435456. Limits one local upload or download.',
      maxTransferInvalid: 'Enter a whole number from 1 to 268435456.',
      insecureHttpWarning: 'This server URL uses http://, so the username and password are sent unencrypted. Use https:// unless you trust the network.',
      save: 'Save',
      saving: 'Saving…',
      saved: 'Saved.',
      saveFailed: 'The Host did not accept the configuration. Review the values and try again.',
      saveError: 'Could not save the configuration: {message}',
      configInvalid: 'Fix the highlighted fields before saving.',
      passwordSaveFailed: 'Password was not updated: {message}',
      passwordClearFailed: 'Could not clear the password: {message}',
      savedConfigPasswordFailed: 'Server settings were saved, but the password was not updated: {message}',
      savedConfigPasswordClearFailed: 'Server settings were saved, but the password was not cleared: {message}',
      savedPasswordConfigSkipped: 'Saved. Configuration edits were not applied because the configuration is read-only.',
      unknownError: 'Unknown error.',
    }

    const zh = {
      summary: '配置 WebDAV 服务器、凭据、根路径和写入权限。',
      loading: '正在加载配置…',
      unavailable: '此条目没有可用的配置。',
      readOnly: '当前配置为只读。',
      externalChange: '配置已在其他位置变更。你未保存的编辑已保留，保存时会覆盖这些字段。',
      urlLabel: '服务器地址',
      urlHint: 'WebDAV 端点，例如 https://dav.example.com/remote.php/dav/files/me/。',
      urlInvalid: '请输入 http:// 或 https:// 开头的服务器地址。',
      urlCredentialsInvalid: '请从服务器地址中移除用户名、密码、查询参数和片段，改用下方字段填写。',
      usernameLabel: '用户名',
      usernameHint: '用于 HTTP Basic 认证。匿名访问时请将用户名和密码都留空。',
      passwordLabel: '密码',
      passwordHint: '密码保存在凭据库的 DSH_WEBDAV_PASSWORD 中，不会写入插件配置。留空表示保留当前密码；清除已保存的密码同样在保存后生效。',
      passwordConfigured: '已配置',
      passwordNotConfigured: '未配置',
      passwordChecking: '检查中…',
      passwordUnknown: '未知',
      passwordWillClear: '保存后清除',
      passwordDescribeFailed: '无法读取密码状态：{message}',
      clearSavedPassword: '清除已保存的密码',
      keepSavedPassword: '保留已保存的密码',
      passwordReadOnly: '当前配置中的密码凭据为只读。',
      rootLabel: '远程根路径',
      rootHint: '将工具限制在服务器地址下的这个文件夹。使用 / 表示整个服务器地址。',
      rootInvalid: '请输入以 / 开头的路径，例如 /team，且不能包含 .、..、查询参数或片段。',
      allowWriteLabel: '允许修改',
      allowWriteHint: '关闭时，webdav 工具只能列出、查看和读取文件。',
      timeoutLabel: '请求超时（毫秒）',
      timeoutHint: '1000 到 120000 之间的整数。',
      timeoutInvalid: '请输入 1000 到 120000 之间的整数。',
      maxTransferLabel: '最大传输大小（字节）',
      maxTransferHint: '1 到 268435456 之间的整数。限制单次本地上传或下载的大小。',
      maxTransferInvalid: '请输入 1 到 268435456 之间的整数。',
      insecureHttpWarning: '该服务器地址使用 http://，用户名和密码会以未加密方式传输。除非你信任该网络，否则请使用 https://。',
      save: '保存',
      saving: '正在保存…',
      saved: '已保存。',
      saveFailed: 'Host 未接受该配置。请检查填写内容后重试。',
      saveError: '保存配置失败：{message}',
      configInvalid: '请先修正高亮的字段。',
      passwordSaveFailed: '密码未更新：{message}',
      passwordClearFailed: '清除密码失败：{message}',
      savedConfigPasswordFailed: '服务器设置已保存，但密码未更新：{message}',
      savedConfigPasswordClearFailed: '服务器设置已保存，但密码未清除：{message}',
      savedPasswordConfigSkipped: '已保存。配置为只读，因此配置编辑未生效。',
      unknownError: '未知错误。',
    }

    function errorText(error) {
      return error instanceof Error ? error.message : String(error)
    }

    function valueFromState(value) {
      const v = value !== null && typeof value === 'object' ? value : {}
      return {
        url: typeof v.url === 'string' ? v.url : '',
        username: typeof v.username === 'string' ? v.username : '',
        basePath: typeof v.basePath === 'string' && v.basePath !== '' ? v.basePath : '/',
        allowWrite: v.allowWrite === true,
        timeoutMs: typeof v.timeoutMs === 'number' ? v.timeoutMs : 30000,
        maxTransferBytes: typeof v.maxTransferBytes === 'number' ? v.maxTransferBytes : 67108864,
      }
    }

    function draftsFromValue(value) {
      const saved = valueFromState(value)
      return {
        url: saved.url,
        username: saved.username,
        basePath: saved.basePath,
        allowWrite: saved.allowWrite,
        timeoutMs: String(saved.timeoutMs),
        maxTransferBytes: String(saved.maxTransferBytes),
      }
    }

    function validateDrafts(drafts, t) {
      const errors = {}
      const url = drafts.url.trim()
      if (url === '') {
        errors.url = t('urlInvalid')
      } else {
        try {
          const parsed = new URL(url)
          if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') errors.url = t('urlInvalid')
          else if (parsed.username !== '' || parsed.password !== '' || parsed.search !== '' || parsed.hash !== '') errors.url = t('urlCredentialsInvalid')
        } catch {
          errors.url = t('urlInvalid')
        }
      }
      const root = drafts.basePath.trim()
      if (root === '' || !root.startsWith('/') || root.includes('?') || root.includes('#') || root.includes('\\')
        || root.split('/').some(segment => segment === '.' || segment === '..')) {
        errors.basePath = t('rootInvalid')
      }
      const timeout = Number(drafts.timeoutMs)
      if (!Number.isInteger(timeout) || timeout < 1000 || timeout > 120000) errors.timeoutMs = t('timeoutInvalid')
      const maxTransfer = Number(drafts.maxTransferBytes)
      if (!Number.isInteger(maxTransfer) || maxTransfer < 1 || maxTransfer > 268435456) errors.maxTransferBytes = t('maxTransferInvalid')
      return errors
    }

    function configOps(drafts, saved) {
      const ops = []
      const url = drafts.url.trim()
      if (url !== saved.url) ops.push({ op: 'set', path: ['url'], value: url })
      if (drafts.username !== saved.username) ops.push({ op: 'set', path: ['username'], value: drafts.username })
      const root = drafts.basePath.trim()
      if (root !== saved.basePath) ops.push({ op: 'set', path: ['basePath'], value: root })
      if (drafts.allowWrite !== saved.allowWrite) ops.push({ op: 'set', path: ['allowWrite'], value: drafts.allowWrite })
      const timeout = Number(drafts.timeoutMs)
      if (timeout !== saved.timeoutMs) ops.push({ op: 'set', path: ['timeoutMs'], value: timeout })
      const maxTransfer = Number(drafts.maxTransferBytes)
      if (maxTransfer !== saved.maxTransferBytes) ops.push({ op: 'set', path: ['maxTransferBytes'], value: maxTransfer })
      return ops
    }

    function messageId(id, error) {
      return error ? `${id}-error` : `${id}-hint`
    }

    function Field(props) {
      const error = props.error
      return h('div', { className: 'dsh-webdav-field' },
        h('label', { className: 'dsh-webdav-label', htmlFor: props.id }, props.label),
        props.children,
        error
          ? h('p', { className: 'dsh-webdav-error', id: `${props.id}-error`, role: 'alert' }, error)
          : h('p', { className: 'dsh-webdav-hint', id: `${props.id}-hint` }, props.hint))
    }

    function WebDavConfig(props) {
      if (props.view === 'summary') return props.t('summary')
      if (props.form === undefined || props.form === null) {
        return h(React.Fragment, null,
          h('style', null, CSS),
          h('p', { className: 'dsh-webdav-notice', role: 'status' }, props.t('unavailable')))
      }
      return h(WebDavPage, props)
    }

    function WebDavPage(props) {
      const t = props.t
      const form = props.form
      const state = form.state
      const saved = valueFromState(state.value)
      const savedKey = JSON.stringify(saved)
      const [drafts, setDrafts] = React.useState(function initialDrafts() { return draftsFromValue(state.value) })
      const draftsRef = React.useRef(drafts)
      draftsRef.current = drafts
      const previousSavedRef = React.useRef(saved)
      const [message, setMessage] = React.useState(null)
      const [externalChange, setExternalChange] = React.useState(false)
      const [touched, setTouched] = React.useState({})
      const [passwordDraft, setPasswordDraft] = React.useState('')
      const [clearStage, setClearStage] = React.useState(false)
      const [cred, setCred] = React.useState({ status: 'loading', configured: false, writable: true, message: '' })
      const [busy, setBusy] = React.useState(false)
      const idBase = React.useId().replace(/[^a-zA-Z0-9_-]/g, '')
      const urlId = `${idBase}-url`
      const usernameId = `${idBase}-username`
      const passwordId = `${idBase}-password`
      const rootId = `${idBase}-root`
      const timeoutId = `${idBase}-timeout`
      const maxTransferId = `${idBase}-max-transfer`
      const allowWriteLabelId = `${idBase}-allow-write-label`
      const allowWriteHintId = `${idBase}-allow-write-hint`
      const validation = validateDrafts(drafts, t)

      React.useEffect(function syncDrafts() {
        if (savedKey === JSON.stringify(previousSavedRef.current)) return
        const currentKey = JSON.stringify(draftsRef.current)
        const nextKey = JSON.stringify(draftsFromValue(state.value))
        const previousKey = JSON.stringify(draftsFromValue(previousSavedRef.current))
        if (currentKey !== nextKey) {
          if (currentKey === previousKey) setDrafts(draftsFromValue(state.value))
          else setExternalChange(true)
        }
        previousSavedRef.current = saved
      }, [savedKey])

      React.useEffect(function clearExternalChange() {
        if (!externalChange) return
        if (JSON.stringify(drafts) === JSON.stringify(draftsFromValue(state.value))) setExternalChange(false)
      }, [externalChange, drafts, savedKey])

      const refreshCredential = React.useCallback(async function refreshCredential() {
        const result = await props.describePassword()
        if (result.ok) {
          setCred({ status: 'ready', configured: result.configured === true, writable: result.writable !== false, message: '' })
        } else {
          setCred({ status: 'error', configured: false, writable: true, message: result.message || '' })
        }
      }, [props.describePassword])

      React.useEffect(function loadCredential() {
        void refreshCredential()
      }, [refreshCredential])

      function markTouched(field) {
        setTouched(function mark(previous) {
          if (previous[field] === true) return previous
          return { ...previous, [field]: true }
        })
      }

      function edit(field, value) {
        setDrafts(function update(previous) { return { ...previous, [field]: value } })
        if (field === 'url' || field === 'basePath' || field === 'timeoutMs' || field === 'maxTransferBytes') markTouched(field)
        setMessage(null)
      }

      function editPassword(value) {
        setPasswordDraft(value)
        if (value !== '') setClearStage(false)
        setMessage(null)
      }

      function toggleClear() {
        setClearStage(function toggle(previous) { return !previous })
        setPasswordDraft('')
        setMessage(null)
      }

      if (state.status === 'loading') {
        return h(React.Fragment, null, h('style', null, CSS), h('p', { className: 'dsh-webdav-notice', role: 'status' }, t('loading')))
      }
      if (state.status === 'unavailable') {
        return h(React.Fragment, null, h('style', null, CSS), h('p', { className: 'dsh-webdav-notice', role: 'status' }, t('unavailable')))
      }

      const visibleErrors = {}
      if (state.writable) {
        for (const field of ['url', 'basePath', 'timeoutMs', 'maxTransferBytes']) {
          if (touched[field] === true && validation[field] !== undefined) visibleErrors[field] = validation[field]
        }
      }
      const configHasVisibleError = Object.keys(visibleErrors).length > 0
      const ops = configOps(drafts, saved)
      const configDirty = ops.length > 0
      const configDisabled = busy || !state.writable
      const credReadOnly = cred.status === 'ready' && !cred.writable
      const passwordUnavailable = cred.status === 'loading' || credReadOnly
      const passwordDisabled = busy || passwordUnavailable
      const passwordChange = passwordDraft !== '' || clearStage
      const passwordBlocked = passwordChange && passwordUnavailable
      const configBlocked = state.writable && configHasVisibleError
      const canSave = !busy && !configBlocked && !passwordBlocked
        && ((state.writable && configDirty) || passwordChange)
      const passwordBadge = clearStage
        ? t('passwordWillClear')
        : cred.status === 'loading'
          ? t('passwordChecking')
          : cred.status === 'ready'
            ? (cred.configured ? t('passwordConfigured') : t('passwordNotConfigured'))
            : t('passwordUnknown')
      const passwordDescribedBy = [
        `${passwordId}-state`,
        `${passwordId}-hint`,
        cred.status === 'error' ? `${passwordId}-credential-error` : '',
        credReadOnly ? `${passwordId}-readonly` : '',
      ].filter(Boolean).join(' ')
      const hasPassword = passwordDraft !== '' || (cred.configured && !clearStage)
      let insecureWarning = false
      try {
        const parsed = new URL(drafts.url.trim())
        insecureWarning = parsed.protocol === 'http:' && (drafts.username !== '' || hasPassword)
      } catch {
        insecureWarning = false
      }

      async function save() {
        if (busy) return
        const currentValidation = validateDrafts(drafts, t)
        const saveConfig = state.writable && ops.length > 0
        const savePassword = passwordDraft !== '' && !passwordUnavailable
        const saveClear = passwordDraft === '' && clearStage && !passwordUnavailable
        const normalizedDrafts = {
          ...drafts,
          url: drafts.url.trim(),
          basePath: drafts.basePath.trim(),
          timeoutMs: String(Number(drafts.timeoutMs)),
          maxTransferBytes: String(Number(drafts.maxTransferBytes)),
        }
        if (saveConfig && ops.some(op => currentValidation[op.path[0]] !== undefined)) {
          setMessage({ kind: 'error', text: t('configInvalid') })
          return
        }
        if (!saveConfig && !savePassword && !saveClear) return
        setBusy(true)
        setMessage(null)
        try {
          let configSaved = false
          if (saveConfig) {
            let accepted
            try {
              accepted = await form.mutate(ops, state.revision)
            } catch (error) {
              setMessage({ kind: 'error', text: t('saveError', { message: errorText(error) }) })
              return
            }
            if (!accepted) {
              setMessage({ kind: 'error', text: t('saveFailed') })
              return
            }
            configSaved = true
            previousSavedRef.current = {
              ...saved,
              url: normalizedDrafts.url,
              username: normalizedDrafts.username,
              basePath: normalizedDrafts.basePath,
              allowWrite: normalizedDrafts.allowWrite,
              timeoutMs: Number(normalizedDrafts.timeoutMs),
              maxTransferBytes: Number(normalizedDrafts.maxTransferBytes),
            }
            setDrafts(normalizedDrafts)
            setExternalChange(false)
          }
          let passwordFailure = null
          if (savePassword) {
            const failure = await props.setPassword(passwordDraft)
            if (failure !== null) passwordFailure = failure || t('unknownError')
            else {
              setPasswordDraft('')
              await refreshCredential()
            }
          } else if (saveClear) {
            const failure = await props.clearPassword()
            if (failure !== null) passwordFailure = failure || t('unknownError')
            else {
              setClearStage(false)
              await refreshCredential()
            }
          }
          if (passwordFailure !== null) {
            if (savePassword) {
              setMessage({
                kind: 'error',
                text: t(configSaved ? 'savedConfigPasswordFailed' : 'passwordSaveFailed', { message: passwordFailure }),
              })
            } else {
              setMessage({
                kind: 'error',
                text: t(configSaved ? 'savedConfigPasswordClearFailed' : 'passwordClearFailed', { message: passwordFailure }),
              })
            }
            return
          }
          setExternalChange(false)
          if (!state.writable && ops.length > 0 && (savePassword || saveClear)) {
            setMessage({ kind: 'success', text: t('savedPasswordConfigSkipped') })
          } else {
            setMessage({ kind: 'success', text: t('saved') })
          }
        } catch (error) {
          setMessage({ kind: 'error', text: t('saveError', { message: errorText(error) }) })
        } finally {
          setBusy(false)
        }
      }

      const input = function input(id, value, field, options) {
        const extra = options || {}
        const error = visibleErrors[field]
        return h('input', {
          id,
          className: 'dsh-webdav-input',
          type: extra.type || 'text',
          value,
          placeholder: extra.placeholder || '',
          autoComplete: extra.autoComplete || 'off',
          spellCheck: false,
          ...(extra.inputMode === undefined ? {} : { inputMode: extra.inputMode }),
          ...(extra.autoCapitalize === undefined ? {} : { autoCapitalize: extra.autoCapitalize }),
          disabled: extra.disabled === true,
          'aria-invalid': error ? 'true' : undefined,
          'aria-describedby': messageId(id, error),
          onChange: (event) => { edit(field, event.target.value) },
          onBlur: () => { markTouched(field) },
        })
      }

      return h(React.Fragment, null,
        h('style', null, CSS),
        h('div', { className: 'dsh-webdav-page' },
          state.writable ? null : h('p', { className: 'dsh-webdav-notice', role: 'status' }, t('readOnly')),
          externalChange ? h('p', { className: 'dsh-webdav-notice', role: 'status' }, t('externalChange')) : null,
          h(Field, {
            id: urlId,
            label: t('urlLabel'),
            hint: t('urlHint'),
            error: visibleErrors.url,
          }, input(urlId, drafts.url, 'url', {
            placeholder: 'https://dav.example.com/remote.php/dav/files/me/',
            autoCapitalize: 'none',
            disabled: configDisabled,
          })),
          insecureWarning ? h('p', { className: 'dsh-webdav-warning', role: 'status' }, t('insecureHttpWarning')) : null,
          h(Field, {
            id: usernameId,
            label: t('usernameLabel'),
            hint: t('usernameHint'),
          }, input(usernameId, drafts.username, 'username', {
            autoComplete: 'username',
            autoCapitalize: 'none',
            disabled: configDisabled,
          })),
          h('div', { className: 'dsh-webdav-field' },
            h('div', { className: 'dsh-webdav-head' },
              h('label', { className: 'dsh-webdav-label', htmlFor: passwordId }, t('passwordLabel')),
              h('span', { className: 'dsh-webdav-badge', id: `${passwordId}-state`, role: 'status' }, passwordBadge),
              cred.configured
                ? h('button', {
                  type: 'button',
                  className: 'dsh-webdav-clear',
                  disabled: passwordDisabled,
                  'aria-describedby': `${passwordId}-hint`,
                  onClick: toggleClear,
                }, clearStage ? t('keepSavedPassword') : t('clearSavedPassword'))
                : null),
            h('input', {
              id: passwordId,
              className: 'dsh-webdav-input',
              type: 'password',
              value: passwordDraft,
              autoComplete: 'new-password',
              spellCheck: false,
              disabled: passwordDisabled,
              'aria-describedby': passwordDescribedBy,
              onChange: (event) => { editPassword(event.target.value) },
            }),
            h('p', { className: 'dsh-webdav-hint', id: `${passwordId}-hint` }, t('passwordHint')),
            credReadOnly
              ? h('p', { className: 'dsh-webdav-notice', id: `${passwordId}-readonly`, role: 'status' }, t('passwordReadOnly'))
              : null,
            cred.status === 'error'
              ? h('p', { className: 'dsh-webdav-error', id: `${passwordId}-credential-error`, role: 'alert' },
                t('passwordDescribeFailed', { message: cred.message || t('unknownError') }))
              : null),
          h(Field, {
            id: rootId,
            label: t('rootLabel'),
            hint: t('rootHint'),
            error: visibleErrors.basePath,
          }, input(rootId, drafts.basePath, 'basePath', { disabled: configDisabled })),
          h('div', { className: 'dsh-webdav-field' },
            h('div', { className: 'dsh-webdav-switch-row' },
              h('span', { className: 'dsh-webdav-label', id: allowWriteLabelId }, t('allowWriteLabel')),
              h('button', {
                type: 'button',
                role: 'switch',
                className: 'dsh-webdav-switch',
                'aria-checked': drafts.allowWrite,
                'aria-labelledby': allowWriteLabelId,
                'aria-describedby': allowWriteHintId,
                disabled: configDisabled,
                onClick: () => { edit('allowWrite', !drafts.allowWrite) },
              }, h('span', { className: 'dsh-webdav-thumb' }))),
            h('p', { className: 'dsh-webdav-hint', id: allowWriteHintId }, t('allowWriteHint'))),
          h(Field, {
            id: timeoutId,
            label: t('timeoutLabel'),
            hint: t('timeoutHint'),
            error: visibleErrors.timeoutMs,
          }, input(timeoutId, drafts.timeoutMs, 'timeoutMs', { inputMode: 'numeric', disabled: configDisabled })),
          h(Field, {
            id: maxTransferId,
            label: t('maxTransferLabel'),
            hint: t('maxTransferHint'),
            error: visibleErrors.maxTransferBytes,
          }, input(maxTransferId, drafts.maxTransferBytes, 'maxTransferBytes', { inputMode: 'numeric', disabled: configDisabled })),
          h('div', { className: 'dsh-webdav-footer' },
            message === null
              ? null
              : h('p', {
                className: `dsh-webdav-message ${message.kind === 'error' ? 'is-error' : 'is-success'}`,
                role: message.kind === 'error' ? 'alert' : 'status',
              }, message.text),
            h('button', {
              type: 'button',
              className: 'dsh-webdav-save',
              disabled: !canSave,
              onClick: save,
            }, busy ? t('saving') : t('save')))))
    }

    return {
      inject: ['slots', 'locale', 'remote', 'remote.credentials'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { en, zh }), 'webdav: dictionaries')
        const credentials = ctx.remote.credentials
        const failureOf = function failureOf(result) {
          return result !== null && result !== undefined && result.error && result.error.message ? result.error.message : ''
        }
        const actions = {
          describePassword: async function describePassword() {
            try {
              const result = await credentials.describe([PASSWORD_REF])
              if (result === null || result === undefined || result.ok !== true) {
                return { ok: false, message: failureOf(result) }
              }
              const info = result.value && result.value[PASSWORD_REF] ? result.value[PASSWORD_REF] : {}
              return { ok: true, configured: info.configured === true, writable: info.writable !== false }
            } catch (error) {
              return { ok: false, message: errorText(error) }
            }
          },
          setPassword: async function setPassword(value) {
            try {
              const result = await credentials.set(PASSWORD_REF, value)
              if (result !== null && result !== undefined && result.ok === true) return null
              return failureOf(result)
            } catch (error) {
              return errorText(error)
            }
          },
          clearPassword: async function clearPassword() {
            try {
              const result = await credentials.unset(PASSWORD_REF)
              if (result !== null && result !== undefined && result.ok === true) return null
              return failureOf(result)
            } catch (error) {
              return errorText(error)
            }
          },
        }
        ctx.slots.inject('plugins.row.config', () => ctx.slots.register({
          name: 'plugins.row.config',
          key: ROW_KEY,
          locale: NS,
          inject: () => actions,
        }, WebDavConfig))
      },
    }
  },
})
