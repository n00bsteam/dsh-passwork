/**
 * Passwork Host plugin for DeepSeek Harness.
 *
 * Registers native `passwork_*` tools on ctx.tools, keeps the API token pair in
 * ctx.credentials, and talks to the self-hosted Passwork API directly. The
 * plugin is dependency-free on purpose: it imports no Harness packages, so it
 * loads the same way from a linked bundle as from an installed one.
 *
 * Record fields round-trip as base64 plaintext, so the plugin supports servers
 * with Passwork client-side encryption disabled (v1).
 */

export const name = 'passwork'
export const inject = ['tools', 'credentials', 'systemPrompt']

const ACCESS_REF = 'PASSWORK_ACCESS_TOKEN'
const REFRESH_REF = 'PASSWORK_REFRESH_TOKEN'
const HOST_REF = 'PASSWORK_HOST'
const VAULT_REF = 'PASSWORK_VAULT'

const PROMPT = [
  'Passwork (self-hosted password manager) is available through the',
  '`passwork_*` tools. Whenever you create or configure a service, store the generated',
  'credentials here instead of pasting them into chat, and look them up before asking the user.',
  'One item per credential set, filed under a per-service folder: always pass',
  '`service="<Service>"` to `passwork_save_item` (the folder is created automatically) and add',
  'tags like `env:<prod|dev>` and `kind:<api|ui|db>`. Use `passwork_search` (with `folder=` to',
  'filter), `passwork_get_item` with `reveal=true` to read a password, and `passwork_list_folders`',
  'to discover the layout. `passwork_set_vault` changes the default vault when the user asks. Never echo a password unless the user asked for it.',
].join(' ')

/** Base64-encode one plaintext field of a record. */
function encodeField(value) {
  return Buffer.from(String(value ?? ''), 'utf8').toString('base64')
}

/** Decode one base64-encoded record field. */
function decodeField(value) {
  if (value === null || value === undefined || value === '') return ''
  return Buffer.from(String(value), 'base64').toString('utf8')
}

/** Build a readable error from a Passwork response body. */
function apiError(data, status) {
  const errors = Array.isArray(data?.errors) ? data.errors : []
  const message = errors
    .map(error => (error.field ? `${error.field}: ${error.message}` : error.message))
    .filter(Boolean)
    .join('; ')
  const error = new Error(message || `Passwork API request failed with HTTP ${status}`)
  error.code = errors[0]?.code ?? `http${status}`
  return error
}

/** Read a response body as JSON when possible. */
async function readBody(response) {
  const text = await response.text()
  if (text === '') return null
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}


const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/

/** Validate one opaque Passwork id used inside an API path. */
function idValue(value, label) {
  if (typeof value !== 'string' || !ID_PATTERN.test(value)) {
    throw new Error(`Аргумент "${label}" должен быть id из букв, цифр, "_" или "-" (1–64 символа).`)
  }
  return value
}

/** Validate tool arguments against the declared JSON Schema (defineTool equivalent). */
function validateArgs(schema, args) {
  const value = args ?? {}
  validateValue(value, schema, '')
  return value
}

function validateValue(value, schema, path) {
  const where = path ? `Аргумент "${path}"` : 'Аргументы'
  if (!schema || typeof schema !== 'object') return
  if (schema.type === 'string' && typeof value !== 'string') throw new Error(`${where}: ожидается строка.`)
  if (schema.type === 'boolean' && typeof value !== 'boolean') throw new Error(`${where}: ожидается boolean.`)
  if (schema.type === 'integer' && !Number.isInteger(value)) throw new Error(`${where}: ожидается целое число.`)
  if (schema.type === 'number' && typeof value !== 'number') throw new Error(`${where}: ожидается число.`)
  if (schema.type === 'array') {
    if (!Array.isArray(value)) throw new Error(`${where}: ожидается массив.`)
    if (schema.items) value.forEach((item, index) => validateValue(item, schema.items, path ? `${path}[${index}]` : `[${index}]`))
  }
  if (schema.type === 'object') {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) {
      throw new Error(`${where}: ожидается объект.`)
    }
    for (const key of schema.required ?? []) {
      if (value[key] === undefined) throw new Error(`Аргумент "${path ? `${path}.${key}` : key}" обязателен.`)
    }
    for (const [key, child] of Object.entries(value)) {
      const property = schema.properties?.[key]
      if (!property) {
        if (schema.additionalProperties === false) throw new Error(`Неизвестный аргумент "${path ? `${path}.${key}` : key}".`)
        continue
      }
      validateValue(child, property, path ? `${path}.${key}` : key)
    }
  }
}

/** JSON-Schema fragment for one string parameter. */
function stringParameter(description) {
  return { type: 'string', description }
}

/**
 * Register every Passwork tool against one plugin activation.
 * @param ctx - host plugin context.
 * @param config - raw row config (`host`, `vault`).
 */
export function apply(ctx, config = {}) {
  const defaultHost = String(config.host ?? '').replace(/\/+$/, '')
  const defaultVault = String(config.vault ?? '')

  let refreshPromise = null
  /** @type {Map<string, boolean>} */
  const encryptionByHost = new Map()

  /** Effective Passwork base URL: UI override, then the row config. */
  async function apiHost() {
    const override = await ctx.credentials.resolve(HOST_REF)
    const value = String(override?.value ?? defaultHost).replace(/\/+$/, '')
    if (!value) {
      throw new Error(
        'Адрес Passwork не настроен: откройте Plugins → Installed plugins → Passwork и укажите сервер, '
        + 'либо задайте host в конфиге плагина.',
      )
    }
    let url
    try {
      url = new URL(value)
    } catch {
      throw new Error('Адрес Passwork должен быть корректным URL.')
    }
    if (url.protocol !== 'https:' && url.protocol !== 'http:') {
      throw new Error('Адрес Passwork должен начинаться с http:// или https://.')
    }
    const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname.toLowerCase())
    if (url.protocol === 'http:' && !loopback) {
      throw new Error('http:// разрешён только для localhost, 127.0.0.1 или [::1]; для остальных используйте https://.')
    }
    return value
  }

  /** Load the token pair from the DSH credential store. */
  async function tokens() {
    const access = await ctx.credentials.resolve(ACCESS_REF)
    const refresh = await ctx.credentials.resolve(REFRESH_REF)
    if (!access?.value || !refresh?.value) {
      throw new Error(
        'Passwork API-токены не настроены: откройте Plugins → Installed plugins → Passwork и сохраните пару.',
      )
    }
    return { access: access.value, refresh: refresh.value }
  }

  /**
   * Rotate the token pair once per concurrent burst and persist both tokens.
   * A request that failed with an already-replaced access token skips the refresh.
   */
  async function rotate(failedAccess) {
    if (refreshPromise) {
      await refreshPromise
      return
    }
    const current = await tokens()
    if (failedAccess && current.access !== failedAccess) return
    refreshPromise = (async () => {
      const base = await apiHost()
      const response = await fetch(new URL(base + '/api/v1/sessions/refresh'), {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${current.access}`,
          'Content-Type': 'application/json',
          'X-Response-Format': 'raw',
        },
        body: JSON.stringify({ refreshToken: current.refresh }),
      })
      const data = await readBody(response)
      if (!response.ok) throw apiError(data, response.status)
      if (typeof data?.accessToken !== 'string' || !data.accessToken
        || typeof data?.refreshToken !== 'string' || !data.refreshToken) {
        throw new Error('Passwork вернул некорректную пару токенов; сохранённая пара не изменена.')
      }
      await ctx.credentials.set(ACCESS_REF, data.accessToken)
      await ctx.credentials.set(REFRESH_REF, data.refreshToken)
      return data
    })()
    try {
      await refreshPromise
    } finally {
      refreshPromise = null
    }
  }

  /** Send one authenticated request; rotate and retry once on an expired access token. */
  async function request(path, options = {}) {
    const { method = 'GET', query, body, retry = true } = options
    const url = new URL((await apiHost()) + path)
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === '') continue
      if (Array.isArray(value)) {
        for (const item of value) url.searchParams.append(key, String(item))
      } else {
        url.searchParams.set(key, String(value))
      }
    }
    const { access } = await tokens()
    const headers = {
      Authorization: `Bearer ${access}`,
      'X-Response-Format': 'raw',
    }
    if (body !== undefined) headers['Content-Type'] = 'application/json'
    const response = await fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const data = await readBody(response)
    const expired = response.status === 401
      && Array.isArray(data?.errors)
      && data.errors.some(error => error.code === 'accessTokenExpired')
    if (expired && retry) {
      await rotate(access)
      return request(path, { ...options, retry: false })
    }
    if (!response.ok) throw apiError(data, response.status)
    return data
  }

  /** Probe client-side encryption for one server; the answer is cached per host. */
  async function probeEncryption() {
    const base = await apiHost()
    if (encryptionByHost.has(base)) return encryptionByHost.get(base)
    try {
      await request('/api/v1/users/master-key/options')
      encryptionByHost.set(base, true)
      return true
    } catch (error) {
      if (error?.code === 'clientSideEncryptionDisabled') {
        encryptionByHost.set(base, false)
        return false
      }
      throw error
    }
  }

  /** Refuse write paths on a server with client-side encryption enabled. */
  async function ensurePlaintext() {
    if (await probeEncryption()) {
      throw new Error(
        'На сервере включено клиентское шифрование Passwork (Zero Knowledge). '
        + 'Плагин v1 поддерживает только серверы с выключенным CSE.',
      )
    }
  }

  /** Every vault visible to the service account. */
  async function vaults() {
    const data = await request('/api/v1/vaults')
    return Array.isArray(data?.items) ? data.items : []
  }

  /** Effective default vault name: UI override, then the row config. */
  async function defaultVaultName() {
    const override = await ctx.credentials.resolve(VAULT_REF)
    return override?.value || defaultVault
  }

  /** Resolve the configured vault by id or name, falling back to the only vault. */
  async function resolveVault(name) {
    const items = await vaults()
    if (items.length === 0) {
      throw new Error(
        'Сервисному аккаунту не выдан доступ ни к одному сейфу. '
        + 'Попросите администратора выдать сервисному аккаунту доступ к сейфу.',
      )
    }
    const match = value => items.find(item => item.id === value)
      ?? items.find(item => (item.name ?? '').trim().toLowerCase() === String(value).trim().toLowerCase())
    if (name) {
      const found = match(name)
      if (!found) {
        throw new Error(`Сейф ${JSON.stringify(name)} не найден. Доступные: ${items.map(v => v.name).join(', ')}`)
      }
      return found
    }
    const wanted = await defaultVaultName()
    if (wanted) {
      const configured = match(wanted)
      if (configured) return configured
    }
    if (items.length === 1) return items[0]
    if (!wanted) {
      throw new Error(
        `Сейф не указан. Доступные: ${items.map(v => v.name).join(', ')}. `
        + 'Задайте его в Plugins → Installed plugins → Passwork или через passwork_set_vault.',
      )
    }
    throw new Error(
      `Сейф ${JSON.stringify(wanted)} не найден. Доступные: ${items.map(v => v.name).join(', ')}. `
      + 'Смените сейф в Plugins → Installed plugins → Passwork или через passwork_set_vault.',
    )
  }

  /** Folders of one vault, optionally limited to a parent folder's children. */
  async function folders(vaultId, parentFolderId) {
    const query = { vaultId }
    if (parentFolderId) query.parentFolderId = parentFolderId
    const data = await request('/api/v1/folders', { query })
    return Array.isArray(data?.items) ? data.items : []
  }

  /** Find one root folder by name, case-insensitively. */
  async function findFolder(vaultId, folderName) {
    const wanted = String(folderName).trim().toLowerCase()
    const items = await folders(vaultId)
    return items.find(item => !item.parentFolderId
      && (item.name ?? '').trim().toLowerCase() === wanted) ?? null
  }

  /** Resolve or create the per-service root folder. */
  async function serviceFolder(vaultId, service) {
    const name = String(service ?? '').trim()
    if (!name) throw new Error('service must not be empty')
    const existing = await findFolder(vaultId, name)
    if (existing) return existing
    const created = await request('/api/v1/folders', {
      method: 'POST',
      body: { vaultId, name },
    })
    return { id: created.id, name }
  }

  /** Summarize one search hit. */
  function summary(item) {
    return {
      id: item.id,
      name: item.name,
      login: item.login ?? null,
      url: item.url ?? (Array.isArray(item.urls) ? item.urls[0] : null),
      vaultId: item.vaultId,
      folderId: item.folderId ?? null,
      tags: item.tags ?? [],
    }
  }

  /** Decode a full item into model-facing JSON. */
  function detail(item, reveal) {
    const MASK = '••••••••'
    const password = decodeField(item.passwordEncrypted)
    return {
      ...summary(item),
      description: item.description ?? null,
      customs: (item.customs ?? []).map(custom => {
        const value = decodeField(custom.value)
        return {
          name: decodeField(custom.name),
          type: decodeField(custom.type),
          value: reveal ? value : (value ? MASK : ''),
          hasValue: Boolean(value),
        }
      }),
      hasPassword: Boolean(item.passwordEncrypted),
      passwordUpdatedAt: item.oldestPasswordUpdatedAt ?? null,
      password: reveal ? password : (password ? MASK : ''),
      passwordRevealed: Boolean(reveal),
      ...(reveal ? {} : { hint: 'Повторите с reveal=true, чтобы получить пароль и значения дополнительных полей.' }),
    }
  }

  /** Search items across the accessible vaults. */
  async function findItems({ query, tags, vaultIds, folderIds }) {
    const data = await request('/api/v1/items/search', {
      query: {
        'query': query || undefined,
        'tags[]': tags?.length ? tags : undefined,
        'vaultIds[]': vaultIds?.length ? vaultIds : undefined,
        'folderIds[]': folderIds?.length ? folderIds : undefined,
      },
    })
    return Array.isArray(data?.items) ? data.items : []
  }

  /** Vault ids to scope a search to. */
  async function scopeVaultIds(vault) {
    if (vault) return [(await resolveVault(vault)).id]
    return (await vaults()).map(item => item.id)
  }

  /** Move an item into another folder of the same vault. */
  async function moveItem(itemId, vaultId, folderId) {
    const item = idValue(itemId, 'item_id')
    const folder = idValue(folderId, 'folder_id')
    await request(`/api/v1/items/${encodeURIComponent(item)}/move`, {
      method: 'POST',
      body: { vaultId, folderId: folder },
    })
  }

  /** Register one native tool with a JSON-Schema parameter surface. */
  function tool(definition) {
    ctx.effect(() => ctx.tools.register({
      name: definition.name,
      description: definition.description,
      parameters: definition.parameters,
      output: {
        schema: {},
        render: (_args, value) => [{ type: 'text', text: JSON.stringify(value, null, 2) }],
      },
      execute: (args) => definition.run(validateArgs(definition.parameters, args)),
    }))
  }

  ctx.effect(() => ctx.systemPrompt.section({ name: 'passwork', order: 850, text: PROMPT }))

  tool({
    name: 'passwork_whoami',
    description: 'Показать аккаунт Passwork, права, сейфы и состояние клиентского шифрования.',
    parameters: { type: 'object', properties: {}, additionalProperties: false },
    async run() {
      const info = await request('/api/v1/users/info')
      const items = await vaults()
      const clientSideEncryption = await probeEncryption()
      let vault = null
      try {
        vault = (await resolveVault()).name
      } catch {
        vault = null
      }
      return {
        host: await apiHost(),
        login: info.login,
        fullName: info.fullName,
        role: info.userRole?.name ?? null,
        permissions: info.permissions ?? [],
        clientSideEncryption,
        vault,
        vaults: items.length,
      }
    },
  })

  tool({
    name: 'passwork_list_vaults',
    description: 'Список сейфов Passwork, доступных сервисному аккаунту.',
    parameters: { type: 'object', properties: {}, additionalProperties: false },
    async run() {
      const items = await vaults()
      return {
        count: items.length,
        vaults: items.map(item => ({
          id: item.id,
          name: item.name,
          itemsCount: item.itemsCount ?? null,
          foldersCount: item.foldersCount ?? null,
        })),
      }
    },
  })

  tool({
    name: 'passwork_list_folders',
    description: 'Список папок-сервисов внутри сейфа Passwork.',
    parameters: {
      type: 'object',
      properties: {
        vault: stringParameter('Сейф: id или имя; по умолчанию из конфига.'),
      },
      additionalProperties: false,
    },
    async run({ vault }) {
      const target = await resolveVault(vault)
      const items = await folders(target.id)
      return {
        vaultId: target.id,
        count: items.length,
        folders: items.map(item => ({
          id: item.id,
          name: item.name,
          parentId: item.parentFolderId ?? null,
          itemsCount: item.itemsCount ?? null,
        })),
      }
    },
  })

  tool({
    name: 'passwork_create_folder',
    description: 'Создать папку сервиса. Обычно не нужен: passwork_save_item(service=…) создаёт её сам.',
    parameters: {
      type: 'object',
      properties: {
        name: stringParameter('Название папки (сервис).'),
        vault: stringParameter('Сейф: id или имя.'),
        parent_folder_id: stringParameter('Id родительской папки, если нужна вложенность.'),
      },
      required: ['name'],
      additionalProperties: false,
    },
    async run({ name, vault, parent_folder_id }) {
      const title = String(name).trim()
      if (!title) throw new Error('Название папки не может быть пустым.')
      const parent = parent_folder_id === undefined || parent_folder_id === null || parent_folder_id === ''
        ? null
        : idValue(parent_folder_id, 'parent_folder_id')
      const target = await resolveVault(vault)
      const items = await folders(target.id, parent ?? undefined)
      const wanted = title.toLowerCase()
      const existing = items.find(item => (item.parentFolderId ?? null) === parent
        && (item.name ?? '').trim().toLowerCase() === wanted)
      if (existing) {
        return { created: false, id: existing.id, name: existing.name, vaultId: target.id }
      }
      const body = { vaultId: target.id, name: title }
      if (parent) body.parentFolderId = parent
      const created = await request('/api/v1/folders', { method: 'POST', body })
      return { created: true, id: created.id, name: title, vaultId: target.id }
    },
  })

  tool({
    name: 'passwork_search',
    description:
      'Поиск записей Passwork по подстроке, тегам, сейфу или папке-сервису; без параметров — все записи. '
      + 'Метаданные без паролей; пароль получают через passwork_get_item(reveal=true).',
    parameters: {
      type: 'object',
      properties: {
        query: stringParameter('Поисковая подстрока.'),
        tags: { type: 'array', items: { type: 'string' }, description: 'Теги, все должны совпасть.' },
        vault: stringParameter('Сейф: id или имя.'),
        folder: stringParameter('Имя папки-сервиса.'),
        limit: { type: 'integer', description: 'Сколько записей вернуть (по умолчанию 25).' },
      },
      additionalProperties: false,
    },
    async run({ query, tags, vault, folder, limit }) {
      const vaultIds = await scopeVaultIds(vault)
      let folderIds
      if (folder) {
        const target = await resolveVault(vault)
        const found = await findFolder(target.id, folder)
        if (!found) {
          const names = (await folders(target.id)).map(item => item.name).join(', ')
          throw new Error(`Папка ${JSON.stringify(folder)} не найдена. Папки: ${names || '—'}`)
        }
        folderIds = [found.id]
      }
      const items = await findItems({ query, tags, vaultIds, folderIds })
      return {
        count: items.length,
        items: items.slice(0, Math.max(1, Number(limit) || 25)).map(summary),
      }
    },
  })

  tool({
    name: 'passwork_get_item',
    description:
      'Получить запись Passwork по id или поисковой строке. Пароль возвращается только при reveal=true.',
    parameters: {
      type: 'object',
      properties: {
        item_id: stringParameter('Id записи.'),
        query: stringParameter('Поисковая строка, если id неизвестен.'),
        vault: stringParameter('Сейф для поиска: id или имя.'),
        reveal: { type: 'boolean', description: 'Раскрыть пароль (по умолчанию false).' },
      },
      additionalProperties: false,
    },
    async run({ item_id, query, vault, reveal }) {
      await ensurePlaintext()
      if (item_id) {
        const id = encodeURIComponent(idValue(item_id, 'item_id'))
        return detail(await request(`/api/v1/items/${id}`), Boolean(reveal))
      }
      if (!query) throw new Error('Укажите item_id или query.')
      const vaultIds = await scopeVaultIds(vault)
      const matches = await findItems({ query, vaultIds })
      if (matches.length === 0) throw new Error(`Записи по запросу ${JSON.stringify(query)} не найдены.`)
      if (matches.length > 1) {
        return {
          count: matches.length,
          hint: 'Уточните запрос или передайте item_id.',
          items: matches.slice(0, 20).map(summary),
        }
      }
      return detail(await request(`/api/v1/items/${encodeURIComponent(matches[0].id)}`), Boolean(reveal))
    },
  })

  tool({
    name: 'passwork_save_item',
    description:
      'Создать новую запись Passwork или обновить существующую (item_id). service="<Сервис>" кладёт '
      + 'запись в папку сервиса (создаётся сама). Пароль, логин, URL, описание, теги и доп. поля '
      + 'передаются как есть; сейф указывается id или именем (vault).',
    parameters: {
      type: 'object',
      properties: {
        name: stringParameter('Название записи.'),
        vault: stringParameter('Сейф: id или имя.'),
        item_id: stringParameter('Id существующей записи для обновления.'),
        service: stringParameter('Сервис: имя папки и место хранения.'),
        login: stringParameter('Логин.'),
        password: stringParameter('Пароль или токен.'),
        url: stringParameter('URL сервиса.'),
        description: stringParameter('Описание: как использовать.'),
        tags: { type: 'array', items: { type: 'string' }, description: 'Теги.' },
        customs: {
          type: 'array',
          description: 'Дополнительные поля.',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              value: { type: 'string' },
              type: { type: 'string' },
            },
            required: ['name'],
            additionalProperties: false,
          },
        },
        folder_id: stringParameter('Id папки, если известен точно.'),
      },
      required: ['name'],
      additionalProperties: false,
    },
    async run(args) {
      await ensurePlaintext()
      const { name, vault, item_id, service, login, password, url, description, tags, customs, folder_id } = args
      const item = item_id === undefined || item_id === null || item_id === ''
        ? null
        : idValue(item_id, 'item_id')
      const folderId = folder_id === undefined || folder_id === null || folder_id === ''
        ? null
        : idValue(folder_id, 'folder_id')
      if (item) {
        const current = await request(`/api/v1/items/${encodeURIComponent(item)}`)
        const vaultId = current.vaultId
        let target = null
        if (folderId) target = { id: folderId, name: null }
        else if (service) target = await serviceFolder(vaultId, service)
        const body = { name: name || current.name || '' }
        if (login !== undefined) body.login = login
        if (url !== undefined) body.url = url
        if (description !== undefined) body.description = description
        if (tags !== undefined) body.tags = tags
        if (password !== undefined) body.passwordEncrypted = encodeField(password)
        if (customs !== undefined) {
          body.customs = customs.map(custom => ({
            name: encodeField(custom.name),
            type: encodeField(custom.type || 'password'),
            value: encodeField(custom.value),
          }))
        }
        await request(`/api/v1/items/${encodeURIComponent(item)}`, { method: 'PATCH', body })
        if (target && current.folderId !== target.id) await moveItem(item, vaultId, target.id)
        return {
          action: 'updated',
          id: item,
          name: body.name,
          vaultId,
          folderId: target?.id ?? current.folderId ?? null,
          folderName: target?.name ?? null,
        }
      }

      const target = await resolveVault(vault)
      let folder = null
      if (folderId) folder = { id: folderId, name: null }
      else if (service) folder = await serviceFolder(target.id, service)
      const body = {
        vaultId: target.id,
        name,
        login: login ?? null,
        url: url ?? null,
        description: description ?? null,
        tags: tags ?? [],
        customs: (customs ?? []).map(custom => ({
          name: encodeField(custom.name),
          type: encodeField(custom.type || 'password'),
          value: encodeField(custom.value),
        })),
      }
      if (folder) body.folderId = folder.id
      if (password !== undefined) body.passwordEncrypted = encodeField(password)
      const created = await request('/api/v1/items', { method: 'POST', body })
      return {
        action: 'created',
        id: created.id,
        name,
        vaultId: target.id,
        vaultName: target.name,
        folderId: folder?.id ?? null,
        folderName: folder?.name ?? null,
      }
    },
  })

  tool({
    name: 'passwork_delete_item',
    description: 'Удалить запись Passwork (в корзину). Требует confirm=true.',
    parameters: {
      type: 'object',
      properties: {
        item_id: stringParameter('Id записи.'),
        confirm: { type: 'boolean', description: 'Подтверждение удаления.' },
      },
      required: ['item_id'],
      additionalProperties: false,
    },
    async run({ item_id, confirm }) {
      if (!confirm) {
        throw new Error('Удаление не подтверждено. Повторите с confirm=true, если это осознанное действие.')
      }
      const id = idValue(item_id, 'item_id')
      const data = await request(`/api/v1/items/${encodeURIComponent(id)}`, { method: 'DELETE' })
      return { action: 'moved-to-bin', itemId: id, binItemId: data?.binItemId ?? null }
    },
  })

  tool({
    name: 'passwork_set_vault',
    description:
      'Задать сейф по умолчанию для сохранения записей. Принимает id или имя. '
      + 'Пустое имя очищает переопределение и возвращает сейф из конфига.',
    parameters: {
      type: 'object',
      properties: {
        vault: stringParameter('Id или имя сейфа; пусто — вернуть сейф из конфига.'),
      },
      required: ['vault'],
      additionalProperties: false,
    },
    async run({ vault }) {
      const name = String(vault ?? '').trim()
      if (!name) {
        await ctx.credentials.unset(VAULT_REF)
        return { cleared: true, vault: await defaultVaultName() }
      }
      const items = await vaults()
      const found = items.find(item => item.id === name)
        ?? items.find(item => (item.name ?? '').trim().toLowerCase() === name.toLowerCase())
      if (!found) {
        throw new Error(`Сейф ${JSON.stringify(name)} не найден. Доступные: ${items.map(v => v.name).join(', ')}.`)
      }
      await ctx.credentials.set(VAULT_REF, found.name)
      return { vault: found.name, id: found.id }
    },
  })
}
