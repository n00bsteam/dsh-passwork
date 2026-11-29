window.__ModuleLoader__.load({
  id: '@n00bsteam/dsh-passwork',
  factory: (require) => {
    const React = require('react')
    const NS = 'settings.passwork'

    const en = {
      title: 'Passwork',
      accessLabel: 'Access token',
      refreshLabel: 'Refresh token',
      accessPlaceholder: 'accessToken from Passwork → service account → API tokens',
      refreshPlaceholder: 'refreshToken from the same pair',
      hint: 'Create or revoke the pair in Passwork: service account → API tokens. The pair is stored in the DSH credential store, not in config.',
      configured: 'Configured',
      missing: 'Not configured',
      save: 'Save',
      saving: 'Saving…',
      clear: 'Clear',
      clearing: 'Clearing…',
      saved: 'Tokens saved. The agent can use them immediately.',
      cleared: 'Tokens removed from the credential store.',
      failed: 'The Host rejected the change.',
      loadFailed: 'Could not read the current token state.',
      bothRequired: 'Enter both tokens, or use Clear.',
      vaultLabel: 'Vault',
      vaultPlaceholder: 'Vault name for new records',
      vaultHint: 'Records are saved into this vault. Leave it empty to use the plugin config vault, or the only vault the service account can access. With several vaults the name is required.',
      vaultDefault: 'Vault: from plugin config',
      vaultSet: 'Vault: set in UI',
      vaultSave: 'Save vault',
      vaultSaved: 'Default vault saved.',
      vaultCleared: 'Vault override cleared; the plugin config vault is used.',
      vaultClear: 'Reset',
      hostLabel: 'Server',
      hostPlaceholder: 'https://passwords.example.com',
      hostHint: 'Base URL of your Passwork instance, used on the next call; leave empty to use the plugin config.',
      hostDefault: 'Server: from plugin config',
      hostSet: 'Server: set in UI',
      hostSave: 'Save server',
      hostSaved: 'Passwork server saved.',
      hostCleared: 'Server override cleared; the plugin config value is used.',
      hostClear: 'Reset',
      hostInvalid: 'Enter an https:// URL (http:// is allowed only for localhost).',
    }

    const ru = {
      title: 'Passwork',
      accessLabel: 'Access-токен',
      refreshLabel: 'Refresh-токен',
      accessPlaceholder: 'accessToken из Passwork → сервисный аккаунт → API-токены',
      refreshPlaceholder: 'refreshToken из той же пары',
      hint: 'Пара создаётся и отзывается в Passwork: сервисный аккаунт → API-токены. Хранится в credential store DSH, не в конфиге.',
      configured: 'Настроены',
      missing: 'Не настроены',
      save: 'Сохранить',
      saving: 'Сохранение…',
      clear: 'Очистить',
      clearing: 'Очистка…',
      saved: 'Токены сохранены. Агент может пользоваться ими сразу.',
      cleared: 'Токены удалены из хранилища.',
      failed: 'Host отклонил изменение.',
      loadFailed: 'Не удалось прочитать текущее состояние токенов.',
      bothRequired: 'Введите оба токена или нажмите «Очистить».',
      vaultLabel: 'Сейф',
      vaultPlaceholder: 'Имя сейфа для новых записей',
      vaultHint: 'Записи сохраняются в этот сейф. Пусто — сейф из конфига или единственный доступный сервисному аккаунту. Если сейфов несколько, имя обязательно.',
      vaultDefault: 'Сейф: из конфига плагина',
      vaultSet: 'Сейф: задан в UI',
      vaultSave: 'Сохранить сейф',
      vaultSaved: 'Сейф по умолчанию сохранён.',
      vaultCleared: 'Переопределение снято; используется сейф из конфига.',
      vaultClear: 'Сбросить',
      hostLabel: 'Сервер',
      hostPlaceholder: 'https://passwords.example.com',
      hostHint: 'Базовый URL вашего Passwork, используется при следующем вызове; пусто — значение из конфига.',
      hostDefault: 'Сервер: из конфига плагина',
      hostSet: 'Сервер: задан в UI',
      hostSave: 'Сохранить сервер',
      hostSaved: 'Адрес сервера сохранён.',
      hostCleared: 'Переопределение снято; используется значение из конфига.',
      hostClear: 'Сбросить',
      hostInvalid: 'Укажите https:// URL (http:// разрешён только для localhost).',
    }

    const ACCESS_REF = 'DSH_PASSWORK_ACCESS_TOKEN'
    const REFRESH_REF = 'DSH_PASSWORK_REFRESH_TOKEN'
    const HOST_REF = 'DSH_PASSWORK_HOST'
    const VAULT_REF = 'DSH_PASSWORK_VAULT'
    // Refs written by 1.0.0; read-only compatibility while the Host migrates.
    const LEGACY_ACCESS_REF = 'PASSWORK_ACCESS_TOKEN'
    const LEGACY_REFRESH_REF = 'PASSWORK_REFRESH_TOKEN'
    const LEGACY_HOST_REF = 'PASSWORK_HOST'
    const LEGACY_VAULT_REF = 'PASSWORK_VAULT'

    const styles = {
      root: { display: 'flex', flexDirection: 'column', gap: '12px', padding: '4px 0 8px' },
      status: { fontSize: '12px', lineHeight: 1.5, color: 'var(--dsw-alias-label-tertiary)' },
      field: { display: 'flex', flexDirection: 'column', gap: '6px' },
      label: { fontSize: '13px', fontWeight: 500, lineHeight: 1.5, color: 'var(--dsw-alias-label-primary)' },
      input: {
        height: '34px',
        padding: '0 12px',
        border: '0.5px solid var(--dsw-alias-border-l4)',
        borderRadius: 'var(--dsw-radius-md)',
        background: 'var(--dsw-alias-bg-layer-3)',
        color: 'var(--dsw-alias-label-primary)',
        fontSize: '13px',
        fontFamily: 'inherit',
        boxSizing: 'border-box',
      },
      hint: { margin: 0, fontSize: '12px', lineHeight: 1.5, color: 'var(--dsw-alias-label-tertiary)' },
      actions: { display: 'flex', alignItems: 'center', gap: '8px' },
      button: {
        height: '32px',
        padding: '0 14px',
        border: '0.5px solid var(--dsw-alias-border-l4)',
        borderRadius: 'var(--dsw-radius-md)',
        background: 'var(--dsw-alias-bg-layer-3)',
        color: 'var(--dsw-alias-label-primary)',
        fontSize: '13px',
        cursor: 'pointer',
      },
      primary: {
        height: '32px',
        padding: '0 14px',
        border: 'none',
        borderRadius: 'var(--dsw-radius-md)',
        background: 'var(--dsw-alias-state-business-primary)',
        color: '#fff',
        fontSize: '13px',
        cursor: 'pointer',
      },
      message: { fontSize: '12px', lineHeight: 1.5, color: 'var(--dsw-alias-state-error-primary)' },
      ok: { fontSize: '12px', lineHeight: 1.5, color: 'var(--dsw-alias-state-success-primary)' },
    }

    function PassworkCard(props) {
      const t = (key) => (props.t ? props.t(key) : (en[key] ?? key))
      const [access, setAccess] = React.useState('')
      const [refresh, setRefresh] = React.useState('')
      const [status, setStatus] = React.useState({ loading: true, access: false, refresh: false, vault: false, host: false })
      const [host, setHost] = React.useState('')
      const [vault, setVault] = React.useState('')
      const [busy, setBusy] = React.useState(false)
      const [message, setMessage] = React.useState(null)

      const reload = React.useCallback(async () => {
        try {
          const info = await props.passworkStatus()
          const configured = (next, legacy) => Boolean(
            info?.[next]?.configured
            || (info?.[legacy]?.configured && info?.[legacy]?.source !== 'env'),
          )
          setStatus({
            loading: false,
            access: configured(ACCESS_REF, LEGACY_ACCESS_REF),
            refresh: configured(REFRESH_REF, LEGACY_REFRESH_REF),
            vault: configured(VAULT_REF, LEGACY_VAULT_REF),
            host: configured(HOST_REF, LEGACY_HOST_REF),
          })
        } catch (error) {
          setStatus({ loading: false, access: false, refresh: false, vault: false, host: false })
          setMessage({ kind: 'error', text: t('loadFailed') })
        }
      }, [])

      React.useEffect(() => { reload() }, [reload])

      const save = async () => {
        if (!access || !refresh) {
          setMessage({ kind: 'error', text: t('bothRequired') })
          return
        }
        setBusy(true)
        setMessage(null)
        try {
          await props.passworkSave(access, refresh)
          setAccess('')
          setRefresh('')
          await reload()
          setMessage({ kind: 'ok', text: t('saved') })
        } catch (error) {
          setMessage({ kind: 'error', text: `${t('failed')} ${error?.message ?? ''}`.trim() })
        } finally {
          setBusy(false)
        }
      }

      const clear = async () => {
        setBusy(true)
        setMessage(null)
        try {
          await props.passworkClear()
          await reload()
          setMessage({ kind: 'ok', text: t('cleared') })
        } catch (error) {
          setMessage({ kind: 'error', text: `${t('failed')} ${error?.message ?? ''}`.trim() })
        } finally {
          setBusy(false)
        }
      }

      const saveHost = async () => {
        const value = host.trim()
        if (!value) {
          await clearHost()
          return
        }
        let url
        try {
          url = new URL(value)
          const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname.toLowerCase())
          if (!['https:', 'http:'].includes(url.protocol) || (url.protocol === 'http:' && !loopback)) {
            throw new Error('invalid')
          }
        } catch {
          setMessage({ kind: 'error', text: t('hostInvalid') })
          return
        }
        setBusy(true)
        setMessage(null)
        try {
          await props.passworkSaveHost(url.origin + url.pathname.replace(/\/+$/, ''))
          setHost('')
          await reload()
          setMessage({ kind: 'ok', text: t('hostSaved') })
        } catch (error) {
          setMessage({ kind: 'error', text: `${t('failed')} ${error?.message ?? ''}`.trim() })
        } finally {
          setBusy(false)
        }
      }

      const clearHost = async () => {
        setBusy(true)
        setMessage(null)
        try {
          await props.passworkClearHost()
          setHost('')
          await reload()
          setMessage({ kind: 'ok', text: t('hostCleared') })
        } catch (error) {
          setMessage({ kind: 'error', text: `${t('failed')} ${error?.message ?? ''}`.trim() })
        } finally {
          setBusy(false)
        }
      }

      const saveVault = async () => {
        const value = vault.trim()
        if (!value) {
          await clearVault()
          return
        }
        setBusy(true)
        setMessage(null)
        try {
          await props.passworkSaveVault(value)
          setVault('')
          await reload()
          setMessage({ kind: 'ok', text: t('vaultSaved') })
        } catch (error) {
          setMessage({ kind: 'error', text: `${t('failed')} ${error?.message ?? ''}`.trim() })
        } finally {
          setBusy(false)
        }
      }

      const clearVault = async () => {
        setBusy(true)
        setMessage(null)
        try {
          await props.passworkClearVault()
          setVault('')
          await reload()
          setMessage({ kind: 'ok', text: t('vaultCleared') })
        } catch (error) {
          setMessage({ kind: 'error', text: `${t('failed')} ${error?.message ?? ''}`.trim() })
        } finally {
          setBusy(false)
        }
      }

      const both = status.access && status.refresh
      const statusText = status.loading ? '' : both ? t('configured') : t('missing')

      return React.createElement('div', { style: styles.root },
        React.createElement('div', { style: styles.status },
          React.createElement('strong', null, t('title')),
          ' — ', statusText,
        ),
        React.createElement('div', { style: styles.field },
          React.createElement('label', { style: styles.label }, t('hostLabel')),
          React.createElement('input', {
            style: styles.input,
            type: 'url',
            autoComplete: 'off',
            spellCheck: false,
            placeholder: t('hostPlaceholder'),
            value: host,
            disabled: busy,
            onChange: event => setHost(event.target.value),
          }),
          React.createElement('div', { style: styles.status }, status.loading ? '' : (status.host ? t('hostSet') : t('hostDefault'))),
        ),
        React.createElement('div', { style: styles.actions },
          React.createElement('button', {
            type: 'button',
            style: styles.button,
            disabled: busy,
            onClick: saveHost,
          }, t('hostSave')),
          React.createElement('button', {
            type: 'button',
            style: styles.button,
            disabled: busy,
            onClick: clearHost,
          }, t('hostClear')),
        ),
        React.createElement('p', { style: styles.hint }, t('hostHint')),
        React.createElement('div', { style: styles.field },
          React.createElement('label', { style: styles.label }, t('vaultLabel')),
          React.createElement('input', {
            style: styles.input,
            type: 'text',
            autoComplete: 'off',
            spellCheck: false,
            placeholder: t('vaultPlaceholder'),
            value: vault,
            disabled: busy,
            onChange: event => setVault(event.target.value),
          }),
          React.createElement('div', { style: styles.status }, status.loading ? '' : (status.vault ? t('vaultSet') : t('vaultDefault'))),
        ),
        React.createElement('div', { style: styles.actions },
          React.createElement('button', {
            type: 'button',
            style: styles.button,
            disabled: busy,
            onClick: saveVault,
          }, t('vaultSave')),
          React.createElement('button', {
            type: 'button',
            style: styles.button,
            disabled: busy,
            onClick: clearVault,
          }, t('vaultClear')),
        ),
        React.createElement('p', { style: styles.hint }, t('vaultHint')),
        React.createElement('div', { style: styles.field },
          React.createElement('label', { style: styles.label }, t('accessLabel')),
          React.createElement('input', {
            style: styles.input,
            type: 'password',
            autoComplete: 'off',
            spellCheck: false,
            placeholder: t('accessPlaceholder'),
            value: access,
            disabled: busy,
            onChange: event => setAccess(event.target.value),
          }),
        ),
        React.createElement('div', { style: styles.field },
          React.createElement('label', { style: styles.label }, t('refreshLabel')),
          React.createElement('input', {
            style: styles.input,
            type: 'password',
            autoComplete: 'off',
            spellCheck: false,
            placeholder: t('refreshPlaceholder'),
            value: refresh,
            disabled: busy,
            onChange: event => setRefresh(event.target.value),
          }),
        ),
        React.createElement('p', { style: styles.hint }, t('hint')),
        message
          ? React.createElement('div', { style: message.kind === 'ok' ? styles.ok : styles.message }, message.text)
          : null,
        React.createElement('div', { style: styles.actions },
          React.createElement('button', {
            type: 'button',
            style: busy ? { ...styles.primary, opacity: 0.6, cursor: 'default' } : styles.primary,
            disabled: busy,
            onClick: save,
          }, busy ? t('saving') : t('save')),
          React.createElement('button', {
            type: 'button',
            style: styles.button,
            disabled: busy,
            onClick: clear,
          }, busy ? t('clearing') : t('clear')),
        ),
      )
    }

    function apply(ctx) {
      const t = ctx.locale.bind(NS)
      ctx.effect(() => ctx.locale.register(NS, { en, ru }), 'passwork: dictionaries')
      const face = {
        passworkStatus: () => ctx.remote.credentials.describe([
          ACCESS_REF, REFRESH_REF, VAULT_REF, HOST_REF,
          LEGACY_ACCESS_REF, LEGACY_REFRESH_REF, LEGACY_VAULT_REF, LEGACY_HOST_REF,
        ]),
        passworkSave: async (access, refresh) => {
          await ctx.remote.credentials.set(ACCESS_REF, access)
          await ctx.remote.credentials.set(REFRESH_REF, refresh)
        },
        passworkClear: async () => {
          await ctx.remote.credentials.unset(ACCESS_REF)
          await ctx.remote.credentials.unset(REFRESH_REF)
          await ctx.remote.credentials.unset(LEGACY_ACCESS_REF)
          await ctx.remote.credentials.unset(LEGACY_REFRESH_REF)
        },
        passworkSaveHost: async (host) => {
          await ctx.remote.credentials.set(HOST_REF, host)
        },
        passworkClearHost: async () => {
          await ctx.remote.credentials.unset(HOST_REF)
          await ctx.remote.credentials.unset(LEGACY_HOST_REF)
        },
        passworkSaveVault: async (vault) => {
          await ctx.remote.credentials.set(VAULT_REF, vault)
        },
        passworkClearVault: async () => {
          await ctx.remote.credentials.unset(VAULT_REF)
          await ctx.remote.credentials.unset(LEGACY_VAULT_REF)
        },
      }
      ctx.effect(() => ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({
        name: 'plugins.bundle.config',
        key: '@n00bsteam/dsh-passwork',
        locale: NS,
        inject: () => ({ ...face, t }),
      }, PassworkCard)), 'passwork: bundle settings page')
    }

    return { apply, NS, inject: ['slots', 'locale', 'remote', 'remote.credentials'] }
  },
})
