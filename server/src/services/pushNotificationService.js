/**
 * Expo Push Notification Dispatcher
 * Sends push notifications directly to Expo push service (https://exp.host/--/api/v2/push/send)
 */

export async function sendExpoPushNotification({ pushTokens, title, body, data = {} }) {
  if (!pushTokens || !Array.isArray(pushTokens) || pushTokens.length === 0) {
    return { success: false, reason: 'No push tokens provided' };
  }

  // Filter valid Expo push tokens
  const validTokens = pushTokens.filter(
    (token) => typeof token === 'string' && (token.startsWith('ExponentPushToken') || token.startsWith('ExpoPushToken'))
  );

  if (validTokens.length === 0) {
    return { success: false, reason: 'No valid Expo push tokens' };
  }

  const messages = validTokens.map((to) => ({
    to,
    sound: 'default',
    title,
    body,
    data,
    priority: 'high',
    channelId: 'default',
  }));

  try {
    const response = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Accept-Encoding': 'gzip, deflate',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(messages),
    });

    const result = await response.json();
    return { success: true, result };
  } catch (error) {
    console.error('[PUSH NOTIFICATION ERROR] Failed to send via Expo:', error.message);
    return { success: false, error: error.message };
  }
}
