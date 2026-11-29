# Passwork

Connect a self-hosted [Passwork](https://passwork.ru) instance to DeepSeek Harness.
The plugin registers native `passwork_*` tools, keeps the API token pair in the DSH
credential store, and files every record under a per-service folder.

## Setup

1. In Passwork, create a service account, grant it access to one or more vaults, and
   generate an API token pair (service account → API tokens).
2. Open **Plugins → Installed plugins → Passwork** (the bundle's own page).
3. Enter the server URL, the access and refresh tokens, and the default vault (optional when the account sees one vault).
4. Save. The agent can use the tools immediately.

## Tools

`passwork_whoami`, `passwork_list_vaults`, `passwork_list_folders`,
`passwork_create_folder`, `passwork_search`, `passwork_get_item`,
`passwork_save_item`, `passwork_delete_item`, `passwork_set_vault`.

## Limitations

- Client-side encryption (Zero Knowledge) is not supported in v1. It is detected
  and refused before any record is read or written, and before folder creation.
- No attachments, shortcuts, or public links.
- The service account sees only the vaults granted to it.
