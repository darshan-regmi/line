// Run with `pnpm test:rules` (starts the Firestore emulator; needs Java and the Firebase CLI).
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment
} from '@firebase/rules-unit-testing'
import {
  arrayUnion,
  doc,
  getDoc,
  increment,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch
} from 'firebase/firestore'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, before, beforeEach, test } from 'node:test'

const SECRET = { email: 'alice@example.com', expoPushTokens: ['ExponentPushToken[alice]'] }
const PROFILE = { uid: 'alice', username: 'alice', followersCount: 0, followingCount: 0 }

let env
const as = (uid) => env.authenticatedContext(uid).firestore()
const seed = (path, data) =>
  env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), path), data))

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-line',
    firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8') }
  })
})
beforeEach(() => env.clearFirestore())
after(() => env.cleanup())

test("stranger reads another user's email or push token: denied", async () => {
  await seed('users/alice', PROFILE)
  await seed('users/alice/private/account', SECRET)
  // Whatever the owner's client tries to put on the public doc must not become readable.
  await updateDoc(doc(as('alice'), 'users/alice'), SECRET).catch(() => {})

  const profile = (await getDoc(doc(as('mallory'), 'users/alice'))).data()
  assert.equal(profile.email, undefined)
  assert.equal(profile.expoPushTokens, undefined)
  await assertFails(getDoc(doc(as('mallory'), 'users/alice/private/account')))
  await assertFails(
    getDoc(doc(env.unauthenticatedContext().firestore(), 'users/alice/private/account'))
  )
})

test('stranger cannot write the private doc', async () => {
  await assertFails(
    setDoc(doc(as('mallory'), 'users/alice/private/account'), SECRET, { merge: true })
  )
})

test('private fields cannot be created on, or added to, the public doc', async () => {
  await assertFails(setDoc(doc(as('alice'), 'users/alice'), { ...PROFILE, ...SECRET }))
  await seed('users/alice', PROFILE)
  await assertFails(updateDoc(doc(as('alice'), 'users/alice'), { email: SECRET.email }))
  await assertFails(updateDoc(doc(as('alice'), 'users/alice'), { expoPushTokens: arrayUnion('x') }))
})

test('owner signs up, reads and updates their own account data', async () => {
  const db = as('alice')
  const batch = writeBatch(db)
  batch.set(doc(db, 'users/alice'), PROFILE)
  batch.set(doc(db, 'users/alice/private/account'), { email: SECRET.email }, { merge: true })
  await assertSucceeds(batch.commit())
  await assertSucceeds(
    setDoc(
      doc(db, 'users/alice/private/account'),
      { expoPushTokens: arrayUnion('ExponentPushToken[alice]') },
      { merge: true }
    )
  )
  assert.deepEqual((await getDoc(doc(db, 'users/alice/private/account'))).data(), SECRET)
})

test('an unmigrated user doc still takes profile edits and follower bumps', async () => {
  await seed('users/alice', { ...PROFILE, ...SECRET })
  await assertSucceeds(updateDoc(doc(as('alice'), 'users/alice'), { bio: 'hi' }))
  await assertSucceeds(
    updateDoc(doc(as('bob'), 'users/alice'), {
      followersCount: increment(1),
      updatedAt: serverTimestamp()
    })
  )
})
