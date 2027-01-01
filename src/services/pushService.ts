import * as Device from 'expo-device'
import * as Notifications from 'expo-notifications'
import { arrayRemove, arrayUnion, doc, setDoc } from 'firebase/firestore'
import { Platform } from 'react-native'

import { db } from '../config/firebase'

/**
 * Push notifications via Expo.
 *
 * Tokens are stored in /users/{uid}/private/account, readable only by their
 * owner, so one client cannot push to another. Delivery needs a server-side
 * sender; see `sendPushToUser`.
 *
 * Reference: https://docs.expo.dev/push-notifications/sending-notifications
 */

export type PushData = {
  type: 'like' | 'comment' | 'follow' | 'dm'
  postId?: string
  commentId?: string
  actorUid?: string
  threadOtherUid?: string
}

// Configure how notifications behave when received with the app open
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false
  })
})

/**
 * Asks the user for permission and returns their Expo push token, or null
 * if denied / running on a simulator / unsupported environment.
 */
export const registerForPushAsync = async (): Promise<string | null> => {
  if (!Device.isDevice) return null

  // Android requires a channel before notifications fire
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Notifications',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#00D9FF'
    })
  }

  const { status: existing } = await Notifications.getPermissionsAsync()
  let status = existing
  if (existing !== 'granted') {
    const { status: requested } = await Notifications.requestPermissionsAsync()
    status = requested
  }
  if (status !== 'granted') return null

  try {
    const tokenResponse = await Notifications.getExpoPushTokenAsync()
    return tokenResponse.data ?? null
  } catch {
    return null
  }
}

const accountDoc = (uid: string) => doc(db, 'users', uid, 'private', 'account')

/** Adds a token to the user's `expoPushTokens` array (arrayUnion dedupes). */
export const savePushToken = async (uid: string, token: string): Promise<void> => {
  try {
    await setDoc(accountDoc(uid), { expoPushTokens: arrayUnion(token) }, { merge: true })
  } catch {
    /* best-effort */
  }
}

/** Removes a token (called on explicit sign-out, etc.) */
export const removePushToken = async (uid: string, token: string): Promise<void> => {
  try {
    await setDoc(accountDoc(uid), { expoPushTokens: arrayRemove(token) }, { merge: true })
  } catch {
    /* best-effort */
  }
}

/**
 * Delivery is disabled: the sender cannot read the recipient's tokens. The call
 * sites stay so a server-side sender has one place to plug in.
 */
export const sendPushToUser = async (
  recipientUid: string,
  title: string,
  body: string,
  data: PushData
): Promise<void> => {
  // eslint-disable-next-line no-console
  if (__DEV__) console.warn(`Push not sent (${data.type}): no server-side sender yet`)
}
