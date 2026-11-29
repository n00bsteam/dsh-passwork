# Passwork

Подключение self-hosted [Passwork](https://passwork.ru) к DeepSeek Harness.
Плагин регистрирует нативные инструменты `passwork_*`, хранит пару API-токенов в
credential store DSH и раскладывает записи по папкам сервисов.

## Настройка

1. В Passwork создайте сервисный аккаунт, выдайте ему доступ к нужным сейфам и
   сгенерируйте пару API-токенов (сервисный аккаунт → API-токены).
2. Откройте **Plugins → Installed plugins → Passwork**.
3. Укажите адрес сервера, access- и refresh-токены, сейф по умолчанию (можно не указывать, если аккаунту доступен один сейф).
4. Сохраните. Инструменты доступны агенту сразу.

## Инструменты

`passwork_whoami`, `passwork_list_vaults`, `passwork_list_folders`,
`passwork_create_folder`, `passwork_search`, `passwork_get_item`,
`passwork_save_item`, `passwork_delete_item`, `passwork_set_vault`.

## Ограничения

- Клиентское шифрование (Zero Knowledge) в v1 не поддерживается: плагин определяет
  его и отказывается читать/писать записи и создавать папки до обращения к данным.
- Нет вложений, ярлыков и публичных ссылок.
- Сервисный аккаунт видит только выданные ему сейфы.
