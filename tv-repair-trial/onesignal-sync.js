async function bindDevicePushOnce(externalId, askPermission) {
  if (!externalId || !('Notification' in window) || Notification.permission === 'denied') return false;
  window.OneSignalDeferred = window.OneSignalDeferred || [];

  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(false), 8000);
    window.OneSignalDeferred.push(async function (OneSignal) {
      try {
        if (!window.__trialOsInit) {
          try {
            await OneSignal.init({ appId: window.TRIAL_CFG.ONESIGNAL_APP_ID });
          } catch (err) {
            const msg = String(err && err.message || err || '');
            if (!/already initialized/i.test(msg)) {
              clearTimeout(timer);
              return resolve(false);
            }
          }
          window.__trialOsInit = true;
        }

        if (askPermission && Notification.permission !== 'granted') {
          if (typeof OneSignal.Notifications?.requestPermission === 'function') {
            await OneSignal.Notifications.requestPermission();
          } else if (typeof Notification.requestPermission === 'function') {
            await Notification.requestPermission();
          }
        }

        if (Notification.permission === 'granted') {
          if (OneSignal.User?.PushSubscription && !OneSignal.User.PushSubscription.optedIn) {
            await OneSignal.User.PushSubscription.optIn();
          }
          if (typeof OneSignal.login === 'function') {
            await OneSignal.login(String(externalId));
          }
          clearTimeout(timer);
          return resolve(true);
        }
        clearTimeout(timer);
        resolve(false);
      } catch (_) {
        clearTimeout(timer);
        resolve(false);
      }
    });
  });
}
