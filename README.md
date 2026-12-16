# WebDAV

This plugin lets the agent work with a WebDAV server through a `webdav` tool and configures it from **Plugins** > **WebDAV** > **Configure**.

## Installation

Install this folder from **Plugins** > **Add plugin** using its absolute path. The folder is linked rather than copied, so its `node_modules` must contain `@deepseek-ai/schemastery`. Run `npm install` in this folder once if `node_modules` is absent. A published or packed copy installs that dependency from its manifest.

## Configure

Open **Plugins**, select **WebDAV**, and open the **webdav** row to reach **Configure**.

- **Server URL**: the WebDAV endpoint, for example `https://dav.example.com/remote.php/dav/files/me/`. The URL must use `http://` or `https://` and must not contain a username, password, query, or fragment.
- **Username**: used for HTTP Basic authentication. Leave both username and password empty for anonymous access. A saved password without a username is sent with an empty username.
- **Password**: stored in the credential store as `DSH_WEBDAV_PASSWORD`, never in plugin configuration. Leave the field blank to keep the current password. **Clear saved password** stages the removal, which is applied when you click **Save**.
- **Remote root path**: restricts the tool to one folder below the server URL. `/` means the whole server URL.
- **Allow changes**: when off (the default), the tool only lists, inspects, and downloads. Turn it on to allow uploads, folder creation, deletion, and moves.
- **Request timeout (ms)**: 1000–120000, default 30000.
- **Maximum transfer size (bytes)**: 1–268435456, default 67108864. Limits one local download or upload.

All changes on this page, including clearing the saved password, are written only by **Save**. Configuration fields are volatile, so the tool picks up saved values without a restart.

Credentials are sent with HTTP Basic authentication. If the server URL uses `http://`, the page warns that the username and password travel unencrypted; use `https://` unless you trust the network.

## Tool actions

`webdav` takes an `action` and a `path` relative to the configured root (`/` means the root):

| Action | Behavior |
|---|---|
| `list` | Lists one directory, non-recursively. |
| `stat` | Reads properties of one path. |
| `download` | Copies raw file bytes from WebDAV to the local filesystem. |
| `upload` | Copies raw file bytes from the local filesystem to WebDAV. |
| `mkdir` | Creates one directory. |
| `delete` | Deletes a file, or a directory and its contents. |
| `move` | Moves or renames one path; `overwrite` defaults to true. |

The configured root itself cannot be downloaded, uploaded, created, deleted, or moved. Paths containing `.` or `..` segments are rejected and cannot escape the root. File content moves through `download` and `upload` only; there are no tool-side text/base64 read or write actions.

`download` writes to `localPath`; when `localPath` is omitted, it saves the file in the session working directory under the remote file name. It refuses to overwrite an existing local file unless `overwrite` is true. The destination's parent directory must exist. `upload` requires `localPath` and needs **Allow changes**; its remote target is `path`. Both actions use the Host filesystem service and transfer raw bytes up to **Maximum transfer size**.

## Limitations

- Authentication supports HTTP Basic only; Digest authentication and OAuth are not supported.
- Directory listings return at most 1000 entries.
- The client relies on the server returning multistatus `href` values below the configured root URL.
- The plugin does not enumerate WebDAV locks, versions, or quotas.
- Local upload and download use the Host filesystem and the session working directory; they do not stream through a remote execution host.
