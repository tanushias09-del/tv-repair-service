async function bindDevicePushOnce(externalId, askPermission) {
  if (!('Notification' in window) || Notification.permission === 'denied') return false;
  window.OneSignalDeferred = window.OneSignalDeferred || [];
  return new Promise((resolve) => {
    window.OneSignalDeferred.push(async function (OneSignal) {
      try {
        if (!window.__trialOsInit) {
          try { await OneSignal.init({ appId: window.TRIAL_CFG.ONESIGNAL_APP_ID }); }
          catch (e) { if (!/already initialized/i.test(String(e && e.message || e))) return resolve(false); }
          window.__trialOsInit = true;
        }
        if (askPermission && !OneSignal.Notifications.permission) {
          await OneSignal.Notifications.requestPermission();
        }
        if (Notification.permission === 'granted') {
          if (OneSignal.User && OneSignal.User.PushSubscription && !OneSignal.User.PushSubscription.optedIn) {
            await OneSignal.User.PushSubscription.optIn();
          }
          await OneSignal.login(String(externalId));
          resolve(true);
        } else {
          resolve(false);
        }
      } catch (_) { resolve(false); }
    });
  });
}
