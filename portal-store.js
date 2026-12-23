const DEVICE_KEY = 'no1tv_device_id_v1';

function getDeviceId() {
    let id = localStorage.getItem(DEVICE_KEY);
    if (!id) {
        id = 'DEV-' + Math.random().toString(36).slice(2) + '-' + Date.now().toString(36);
        localStorage.setItem(DEVICE_KEY, id);
    }
    return id;
}

function getSession() {
    try {
        const raw = localStorage.getItem(STORE_KEYS.SESSION);
        if (!raw) return null;
        const session = JSON.parse(raw);
        if (!session || session.deviceId !== getDeviceId()) return null;
        return session;
    } catch (e) {
        return null;
    }
}

function setDeviceSession(payload) {
    const session = { ...payload, deviceId: getDeviceId(), loginAt: Date.now() };
    localStorage.setItem(STORE_KEYS.SESSION, JSON.stringify(session));
}

function logoutStaff() {
    localStorage.removeItem(STORE_KEYS.SESSION);
    window.location.replace('staff-login.html');
}

function requireRole(expectedRole) {
    const session = getSession();
    if (!session || session.role !== expectedRole) {
        logoutStaff();
        return null;
    }

    if (expectedRole === 'technician') {
        const tech = getTechnicians().find(t => t.id === session.techId);
        if (!tech || tech.active === false) {
            logoutStaff();
            return null;
        }
    }
    return session;
}
