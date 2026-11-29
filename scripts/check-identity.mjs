#!/usr/bin/env node
/**
 * Keep the package identity consistent across the manifest, the bundle patch and
 * the browser module. Renaming the package without updating all three makes the
 * bundle silently fail to activate.
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const packageDir = resolve(root, 'packages/dsh-passwork')
const manifest = JSON.parse(readFileSync(resolve(packageDir, 'package.json'), 'utf8'))
const patch = readFileSync(resolve(packageDir, 'cordis.patch.yml'), 'utf8')
const client = readFileSync(resolve(packageDir, 'client.js'), 'utf8')
const indexPath = resolve(packageDir, 'index.js')
const index = readFileSync(indexPath, 'utf8')
const problems = []

const expect = (condition, message) => { if (!condition) problems.push(message) }

expect(typeof manifest.name === 'string' && manifest.name.length > 0, 'package.json name is missing')
const name = manifest.name

expect(manifest.dsh?.bundle?.patch === './cordis.patch.yml', 'dsh.bundle.patch must be ./cordis.patch.yml')
expect(manifest.dsh?.client?.platform === 'web', 'dsh.client.platform must be web')
expect(manifest.exports?.['./client'] === './client.js', 'exports["./client"] must be ./client.js')
expect(manifest.repository?.directory === 'packages/dsh-passwork', 'repository.directory must be packages/dsh-passwork')
expect(patch.includes(`name: '${name}'`), `cordis.patch.yml must insert ${name}`)
expect(client.includes(`id: '${name}'`), `client.js module id must be ${name}`)
expect(client.includes(`key: '${name}'`), `client.js bundle config key must be ${name}`)
expect(!/[А-Яа-яЁё]/.test(index), 'index.js must keep model-facing text in English')

for (const file of ['index.js', 'client.js', 'cordis.patch.yml', 'icon.svg', 'LICENSE', 'README.md']) {
  expect(existsSync(resolve(packageDir, file)), `missing ${file}`)
}
for (const dir of ['locale', 'docs']) {
  expect(existsSync(resolve(packageDir, dir)), `missing ${dir}/`)
}

if (problems.length > 0) {
  console.error('identity check failed:')
  for (const problem of problems) console.error(`- ${problem}`)
  process.exit(1)
}
console.log(`identity ok: ${name}`)
