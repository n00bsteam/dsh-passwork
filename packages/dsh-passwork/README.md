# Passwork for DeepSeek Harness

Native DeepSeek Harness plugin for a self-hosted [Passwork](https://passwork.ru) password
manager. The agent can search, read and store credentials through the Passwork API — and
keeps them out of the chat history.

## Features

- Native tools `passwork_*`, no MCP bridge and no external runtime.
- Token pair lives in the DSH credential store, rotated automatically.
- Server URL, tokens and default vault are configured in **Plugins → Installed plugins → Passwork**.
- Records are filed under a per-service folder (`Grafana/`, `Stripe/`, `Hindsight/`).
- Passwords are masked by default; `reveal=true` is an explicit action.
- A system-prompt section tells every session to store new credentials here.

## Requirements

- DeepSeek Harness with the Web UI.
- Passwork 7.x with **client-side encryption disabled**. Host plugin v1 does not
  implement Passwork's Zero Knowledge crypto and reports a clear error when CSE is on.
- A Passwork service account and an API token pair for it.

## Install

From the plugin marketplace, or by package name:

```text
Plugins → Add plugin → @n00bsteam/dsh-passwork
```

Enable the bundle. The plugin appears as **Passwork** in **Plugins**.

## Setup

1. In Passwork create a service account, grant it access to the vaults it needs, and
   generate an API token pair (`service account → API tokens`).
2. Open **Plugins → Installed plugins → Passwork** (the bundle's own page).
3. Fill in:
   - **Server** — base URL, e.g. `https://passwords.example.com`;
   - **Access token** and **Refresh token** — the pair from step 1;
   - **Vault** — the default vault for new records (optional when the account sees one vault).
4. Save. Status lines show whether the server, tokens and vault are configured.

## Tools

| Tool | Purpose |
|---|---|
| `passwork_whoami` | account, role, permissions, effective vault, CSE status |
| `passwork_list_vaults` | vaults visible to the service account |
| `passwork_list_folders` | per-service folders |
| `passwork_create_folder` | create a folder (usually automatic) |
| `passwork_search` | search by text, tags, vault or folder |
| `passwork_get_item` | full record; password only with `reveal=true` |
| `passwork_save_item` | create or update; `service=` files it under the service folder |
| `passwork_delete_item` | move to bin; requires `confirm=true` |
| `passwork_set_vault` | change the default vault |

Example:

```jsonc
{"name": "Grafana admin", "service": "Grafana", "login": "admin",
 "password": "…", "url": "https://grafana.example",
 "tags": ["env:prod", "kind:ui"],
 "customs": [{"name": "API key", "value": "…"}]}
```

## Folder convention

```text
Vault/
├── Grafana/     Grafana admin — grafana.example
├── Stripe/      Stripe prod — secret key
└── Hindsight/   Hindsight UI — 10.0.0.5
                Hindsight API — 10.0.0.5
```

Always pass `service="<Service>"` to `passwork_save_item`: the plugin finds or creates
the root folder and files the record there. Changing `service=` on update moves it.

Recommended tags: `env:prod|dev`, `kind:api|ui|db|ssh`, plus infrastructure tags.

## Storage and security

- Tokens live in the DSH credential store under `PASSWORK_ACCESS_TOKEN` and
  `PASSWORK_REFRESH_TOKEN`; they never enter plugin config.
- The pair is stored as two credential refs rather than one atomic record: the
  browser credentials API can write refs only. Rotation is serialized inside one
  Host process; two Hosts sharing a profile are not coordinated.
- The server URL and default vault are stored as non-secret `PASSWORK_HOST` and
  `PASSWORK_VAULT` refs and can be edited from the bundle page.
- The server URL must be `https://`; `http://` is accepted only for `localhost`,
  `127.0.0.1`, and `[::1]`.
- On update, omitted fields are preserved (verified against Passwork 7.x); passing
  `customs` replaces the record's whole custom-field set.
- The access token is refreshed automatically; the rotated pair replaces both refs.
- Passwords and custom-field values stay masked unless `reveal=true` is requested.
- Use a dedicated service account with access only to the vaults the agent needs.

## Limitations

- Client-side encryption (Zero Knowledge) is not supported in v1.
- No attachments, shortcuts, or public links.
- Only vaults granted to the service account are visible.
- The card cannot display the currently stored server/vault value (the credential store
  never returns values); it shows whether they are configured.

## Development

The package is dependency-free: `index.js` registers tools on `ctx.tools`, `client.js`
registers the settings card in the `plugins.bundle.config` slot. Both are plain ESM served
directly, no build step.

## License

Apache-2.0.

---

# Passwork для DeepSeek Harness

Нативный плагин для self-hosted Passwork. Агент ищет, читает и сохраняет пароли через
API, не выкладывая их в чат.

## Установка

Через маркетплейс плагинов или по имени пакета:

```text
Plugins → Add plugin → @n00bsteam/dsh-passwork
```

Открой **Plugins → Installed plugins → Passwork** и укажи:

- **Сервер** — базовый URL Passwork;
- **Access-токен** и **Refresh-токен** — пара сервисного аккаунта;
- **Сейф** — сейф по умолчанию (можно не указывать, если аккаунту доступен один).

## Инструменты

`passwork_whoami`, `passwork_list_vaults`, `passwork_list_folders`,
`passwork_create_folder`, `passwork_search`, `passwork_get_item`,
`passwork_save_item`, `passwork_delete_item`, `passwork_set_vault`.

Записи раскладываются по папкам сервисов: `passwork_save_item(service="Grafana", …)`
создаёт папку `Grafana` в корне сейфа. Пароли по умолчанию маскируются, раскрываются
только при `reveal=true`.

## Ограничения

- Клиентское шифрование Passwork (Zero Knowledge) в v1 не поддерживается — нужен сервер
  с выключенным CSE.
- Нет вложений, ярлыков и публичных ссылок.
- Видны только сейфы, выданные сервисному аккаунту.

## Лицензия

Apache-2.0.
