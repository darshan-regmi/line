/* global jest */
require('react-native-gesture-handler/jestSetup')

const mockAsyncStorage = require('@react-native-async-storage/async-storage/jest/async-storage-mock')

// Firebase validates its config eagerly; unit tests do not talk to Firebase, so
// give it harmless placeholder credentials instead of requiring .env.local.
process.env.EXPO_PUBLIC_FIREBASE_API_KEY = 'demo-api-key'
process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN = 'demo.firebaseapp.com'
process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID = 'demo-project'
process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET = 'demo-project.appspot.com'
process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID = '000000000000'
process.env.EXPO_PUBLIC_FIREBASE_APP_ID = '1:000000000000:web:demo'

jest.mock('@react-native-async-storage/async-storage', () => mockAsyncStorage)
