// Removes the legacy `email` and `expoPushTokens` fields from /users/{uid}.
// Nothing is copied: Firebase Auth holds the email, and the app saves the push token
// to /users/{uid}/private/account again at the next sign-in.
//
// USAGE (dry run unless --apply is given):
//   node scripts/migrate-private-user-data.js --project <project-id>
//   node scripts/migrate-private-user-data.js --project <project-id> --apply
//
// Needs `service-account.json` in the project root (see backfill-search-fields.js),
// or FIRESTORE_EMULATOR_HOST to run against the emulator. Safe to re-run.

const path = require('path')
const admin = require('firebase-admin')

const migrate = async (db, { apply = false } = {}) => {
  const { FieldValue } = admin.firestore
  const snap = await db.collection('users').get()
  const legacy = snap.docs.filter((d) => 'email' in d.data() || 'expoPushTokens' in d.data())

  for (const user of legacy) {
    // Log ids only, never the values
    console.log(`  ${apply ? 'stripping' : 'would strip'} users/${user.id}`)
    if (apply) {
      await user.ref.update({ email: FieldValue.delete(), expoPushTokens: FieldValue.delete() })
    }
  }

  console.log(`${legacy.length} of ${snap.size} user docs ${apply ? 'stripped' : 'to strip'}`)
  return legacy.length
}

const run = async () => {
  const args = process.argv.slice(2)
  const projectId = args[args.indexOf('--project') + 1]
  if (!args.includes('--project') || !projectId) {
    throw new Error('Usage: migrate-private-user-data.js --project <project-id> [--apply]')
  }
  const apply = args.includes('--apply')

  const options = { projectId }
  if (!process.env.FIRESTORE_EMULATOR_HOST) {
    options.credential = admin.credential.cert(
      require(path.join(__dirname, '..', 'service-account.json'))
    )
  }
  admin.initializeApp(options)

  console.log(`${apply ? 'APPLY' : 'DRY RUN (nothing is written)'} on project: ${projectId}`)
  await migrate(admin.firestore(), { apply })
}

if (require.main === module) {
  run().catch((err) => {
    console.error('Migration failed:', err.message)
    process.exit(1)
  })
}

module.exports = { migrate }
