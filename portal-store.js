// NO.1 TV REPAIR IN NOIDA - Secure Portal Store & Auth Engine
const STORE_KEYS = {
    ADMIN_HASH: 'no1tv_admin_pass_hash_v1',
    SESSION: 'no1tv_active_session_v1',
    TECHS: 'no1tv_technicians_v1',
    JOBS: 'no1tv_jobs_v1',
    SETTINGS: 'no1tv_settings_v1'
};

// Default Admin Password: "admin123" (SHA-256 hash) - Admin can change it anytime from Admin Settings
const DEFAULT_ADMIN_HASH = '240be518fabd2724ddb6f04eeb1da5967448d7e831c08c8fa822809f74c720a9';

async function sha256(text) {
    const msgBuffer = new TextEncoder().encode(text);
    const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

function initStore() {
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
            qrImageData: '' // Optional uploaded Razorpay QR image; falls back to auto-generated UPI QR
        }));
    }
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
}

async function loginAdmin(password) {
    const hash = await sha256(password.trim());
    const storedHash = localStorage.getItem(STORE_KEYS.ADMIN_HASH) || DEFAULT_ADMIN_HASH;
    if (hash === storedHash) {
        const session = {
            role: 'admin',
            name: 'Super Admin',
            loginAt: Date.now()
        };
        sessionStorage.setItem(STORE_KEYS.SESSION, JSON.stringify(session));
        return true;
    }
    return false;
}

async function changeAdminPassword(oldPassword, newPassword) {
    const ok = await loginAdmin(oldPassword);
    if (!ok) return { success: false, message: 'Purana password galat hai.' };
    if (!newPassword || newPassword.trim().length < 6) {
        return { success: false, message: 'Naya password kam se kam 6 characters ka rakhein.' };
    }
    const newHash = await sha256(newPassword.trim());
    localStorage.setItem(STORE_KEYS.ADMIN_HASH, newHash);
    return { success: true, message: 'Admin password safely update ho gaya hai.' };
}

function loginTechnician(username, password) {
    const u = username.trim().toLowerCase();
    const p = password.trim();
    const techs = getTechnicians();
    const found = techs.find(t => t.username.toLowerCase() === u && t.password === p);
    if (!found) {
        return { success: false, message: 'Invalid Username ya Password. Sirf Admin dwara diya gaya ID/Password hi kaam karega.' };
    }
    if (found.active === false) {
        return { success: false, message: 'Aapki ID Admin dwara temporarily deactivate ki gayi hai.' };
    }
    const session = {
        role: 'technician',
        techId: found.id,
        name: found.name,
        username: found.username,
        phone: found.phone,
        loginAt: Date.now()
    };
    sessionStorage.setItem(STORE_KEYS.SESSION, JSON.stringify(session));
    return { success: true, tech: found };
}

function getSession() {
    try {
        return JSON.parse(sessionStorage.getItem(STORE_KEYS.SESSION));
    } catch (e) {
        return null;
    }
}

function requireRole(expectedRole) {
    const session = getSession();
    if (!session || session.role !== expectedRole) {
        window.location.replace('staff-login.html');
        return null;
    }
    return session;
}

function logoutStaff() {
    sessionStorage.removeItem(STORE_KEYS.SESSION);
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
