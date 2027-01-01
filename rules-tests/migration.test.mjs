import admin from 'firebase-admin'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'

import script from '../scripts/migrate-private-user-data.js'

const projectId = 'demo-line-migration'
let db

before(() => {
  // Refuse to touch anything but the emulator
  assert.ok(process.env.FIRESTORE_EMULATOR_HOST, 'run via pnpm test:rules')
  admin.initializeApp({ projectId })
  db = admin.firestore()
})
after(() => admin.app().delete())

test('dry run writes nothing; apply removes the fields and can be re-run', async () => {
  const legacy = db.doc('users/legacy')
  await legacy.set({ username: 'a', email: 'a@example.com', expoPushTokens: ['old'] })

  const cli = fileURLToPath(new URL('../scripts/migrate-private-user-data.js', import.meta.url))
  execFileSync(process.execPath, [cli, '--project', projectId])
  assert.equal((await legacy.get()).data().email, 'a@example.com')

  assert.equal(await script.migrate(db, { apply: true }), 1)
  assert.deepEqual((await legacy.get()).data(), { username: 'a' })
  assert.equal(await script.migrate(db, { apply: true }), 0)
})
