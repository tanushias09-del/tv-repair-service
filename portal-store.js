// NO.1 TV REPAIR IN NOIDA - Cloud-Synced Portal Store & Device-Bound Auth Engine
const SUPABASE_URL = 'https://yvrirdnffoqjnbjmheha.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inl2cmlyZG5mZm9xam5iam1oZWhhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTgwMzc1NzcsImV4cCI6MjExMzYxMzU3N30.h0zYWUp4y3GJTRo-iWYBLAQUj4SVzk3Vs-IsbBwArvY';

const STORE_KEYS = {
    ADMIN_HASH: 'no1tv_admin_pass_hash_v2',
    SESSION: 'no1tv_active_session_v1',
    TECHS: 'no1tv_technicians_v1',
    JOBS: 'no1tv_jobs_v1',
    SETTINGS: 'no1tv_settings_v1'
};

const SYNCED_KEYS = [
    STORE_KEYS.ADMIN_HASH,
    STORE_KEYS.TECHS,
    STORE_KEYS.JOBS,
    STORE_KEYS.SETTINGS
];

const DEVICE_KEY = 'no1tv_device_id_v1';

// Permanent Admin Password (SHA-256 hash)
const DEFAULT_ADMIN_HASH = '04609c0c7b146cba2c788b6606e8c9ae6e15bbb5092eda048684b541dee2b362';

async function sha256(text) {
    const msgBuffer = new TextEncoder().encode(text);
    const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

function getDeviceId() {
    let id = localStorage.getItem(DEVICE_KEY);
    if (!id) {
        id = 'DEV-' + Math.random().toString(36).slice(2) + '-' + Date.now().toString(36);
        localStorage.setItem(DEVICE_KEY, id);
    }
    return id;
}

// --- Supabase Cloud Sync Helpers ---
async function pushKeyToCloud(key, parsedValue) {
    try {
        await fetch(`${SUPABASE_URL}/rest/v1/portal_store`, {
            method: 'POST',
            headers: {
                'apikey': SUPABASE_KEY,
                'Authorization': `Bearer ${SUPABASE_KEY}`,
                'Content-Type': 'application/json',
                'Prefer': 'resolution=merge-duplicates'
            },
            body: JSON.stringify({
                key: key,
                value: parsedValue,
                updated_at: new Date().toISOString()
            })
        });
    } catch (err) {
        console.warn('Cloud save failed, keeping local copy:', err);
    }
}

async function pullAllFromCloud() {
    try {
        const res = await fetch(`${SUPABASE_URL}/rest/v1/portal_store?select=key,value`, {
            method: 'GET',
            headers: {
                'apikey': SUPABASE_KEY,
                'Authorization': `Bearer ${SUPABASE_KEY}`
            }
        });
        if (!res.ok) return false;
        const rows = await res.json();
        if (!Array.isArray(rows)) return false;

        let changed = false;
        for (const row of rows) {
            if (SYNCED_KEYS.includes(row.key)) {
                const serialized = (row.key === STORE_KEYS.ADMIN_HASH)
                    ? String(row.value)
                    : JSON.stringify(row.value);
                if (localStorage.getItem(row.key) !== serialized) {
                    localStorage.setItem(row.key, serialized);
                    changed = true;
                }
            }
        }

        // Instant Technician Revocation Check
        const sessionRaw = localStorage.getItem(STORE_KEYS.SESSION);
        if (sessionRaw) {
            const session = JSON.parse(sessionRaw);
            if (session && session.role === 'technician') {
                const tech = getTechnicians().find(t => t.id === session.techId);
                if (!tech || tech.active === false) {
                    localStorage.removeItem(STORE_KEYS.SESSION);
                    if (!window.location.pathname.endsWith('staff-login.html')) {
                        window.location.replace('staff-login.html');
                    }
                }
            }
        }
        return changed;
    } catch (err) {
        console.warn('Cloud sync skipped:', err);
        return false;
    }
}

function initStore() {
    getDeviceId();
    localStorage.removeItem('no1tv_admin_pass_hash_v1');

    if (!localStorage.getItem(STORE_KEYS.ADMIN_HASH)) {
        localStorage.setItem(STORE_KEYS.ADMIN_HASH, DEFAULT_ADMIN_HASH);
    }
    if (!localStorage.getItem(STORE_KEYS.TECHS)) {
        localStorage.setItem(STORE_KEYS.TECHS, JSON.stringify([]));
    }
    if (!localStorage.getItem(STORE_KEYS.JOBS)) {
        localStorage.setItem(STORE_KEYS.JOBS, JSON.stringify([]));
    }
    if (!localStorage.getItem(STORE_KEYS.SETTINGS)) {
        localStorage.setItem(STORE_KEYS.SETTINGS, JSON.stringify({
            upiId: '8700239344@ybl',
            merchantName: 'NO.1 TV REPAIR IN NOIDA',
            qrImageData: ''
        }));
    }

    // Page load hote hi cloud se latest data lao aur har 10 second mein check karo
    pullAllFromCloud();
    setInterval(pullAllFromCloud, 10000);
}

initStore();

function getTechnicians() {
    try {
        return JSON.parse(localStorage.getItem(STORE_KEYS.TECHS)) || [];
    } catch (e) {
        return [];
    }
}

function saveTechnicians(list) {
    localStorage.setItem(STORE_KEYS.TECHS, JSON.stringify(list));
    pushKeyToCloud(STORE_KEYS.TECHS, list);
}

function getJobs() {
    try {
        return JSON.parse(localStorage.getItem(STORE_KEYS.JOBS)) || [];
    } catch (e) {
        return [];
    }
}

function saveJobs(list) {
    localStorage.setItem(STORE_KEYS.JOBS, JSON.stringify(list));
    pushKeyToCloud(STORE_KEYS.JOBS, list);
}

function getSettings() {
    try {
        return JSON.parse(localStorage.getItem(STORE_KEYS.SETTINGS)) || {
            upiId: '8700239344@ybl',
            merchantName: 'NO.1 TV REPAIR IN NOIDA',
            qrImageData: ''
        };
    } catch (e) {
        return { upiId: '8700239344@ybl', merchantName: 'NO.1 TV REPAIR IN NOIDA', qrImageData: '' };
    }
}

function saveSettings(obj) {
    localStorage.setItem(STORE_KEYS.SETTINGS, JSON.stringify(obj));
    pushKeyToCloud(STORE_KEYS.SETTINGS, obj);
}

function setDeviceSession(payload) {
    const session = {
        ...payload,
        deviceId: getDeviceId(),
        loginAt: Date.now()
    };
    localStorage.setItem(STORE_KEYS.SESSION, JSON.stringify(session));
}

async function loginAdmin(password) {
    await pullAllFromCloud();
    const clean = (password || '').trim();
    const hash = await sha256(clean);
    const storedHash = localStorage.getItem(STORE_KEYS.ADMIN_HASH) || DEFAULT_ADMIN_HASH;

    if (hash === storedHash) {
        setDeviceSession({
            role: 'admin',
            name: 'Super Admin'
        });
        return true;
    }
    return false;
}

async function changeAdminPassword(oldPassword, newPassword) {
    const ok = await loginAdmin(oldPassword);
    if (!ok) return { success: false, message: 'Current password is incorrect.' };
    if (!newPassword || newPassword.trim().length < 6) {
        return { success: false, message: 'New password must be at least 6 characters.' };
    }
    const newHash = await sha256(newPassword.trim());
    localStorage.setItem(STORE_KEYS.ADMIN_HASH, newHash);
    await pushKeyToCloud(STORE_KEYS.ADMIN_HASH, newHash);
    return { success: true, message: 'Admin password updated successfully.' };
}

function loginTechnician(username, password) {
    const u = username.trim().toLowerCase();
    const p = password.trim();
    const techs = getTechnicians();
    const found = techs.find(t => t.username.toLowerCase() === u && t.password === p);
    if (!found) {
        return { success: false, message: 'Invalid username or password. Only admin-issued credentials are accepted.' };
    }
    if (found.active === false) {
        return { success: false, message: 'Your account has been deactivated by the administrator.' };
    }
    setDeviceSession({
        role: 'technician',
        techId: found.id,
        name: found.name,
        username: found.username,
        phone: found.phone
    });
    return { success: true, tech: found };
}

function getSession() {
    try {
        const raw = localStorage.getItem(STORE_KEYS.SESSION);
        if (!raw) return null;
        const session = JSON.parse(raw);
        if (!session || session.deviceId !== getDeviceId()) return null;

        if (session.role === 'technician') {
            const tech = getTechnicians().find(t => t.id === session.techId);
            if (!tech || tech.active === false) {
                localStorage.removeItem(STORE_KEYS.SESSION);
                return null;
            }
        }
        return session;
    } catch (e) {
        return null;
    }
}

function requireRole(expectedRole) {
    const session = getSession();
    if (!session || session.role !== expectedRole) {
        localStorage.removeItem(STORE_KEYS.SESSION);
        window.location.replace('staff-login.html');
        return null;
    }
    return session;
}

function logoutStaff() {
    localStorage.removeItem(STORE_KEYS.SESSION);
    window.location.replace('staff-login.html');
}

function generateOTP() {
    return Math.floor(1000 + Math.random() * 9000).toString();
}

function formatCleanPhone(phone) {
    const digits = (phone || '').replace(/\D/g, '');
    if (digits.length === 10) return '91' + digits;
    if (digits.length === 12 && digits.startsWith('91')) return digits;
    return digits;
}
