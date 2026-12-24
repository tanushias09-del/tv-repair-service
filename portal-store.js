// NO.1 TV REPAIR IN NOIDA - Cloud-Synced Portal Store, Device-Bound Auth & Live Lead Alerts
const SUPABASE_URL = 'https://yvrirdnffoqjnbjmheha.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inl2cmlyZG5mZm9xam5iam1oZWhhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTgwMzc1NzcsImV4cCI6MjExMzYxMzU3N30.h0zYWUp4y3GJTRo-iWYBLAQUj4SVzk3Vs-IsbBwArvY';

const STORE_KEYS = {
    ADMIN_HASH: 'no1tv_admin_pass_hash_v2',
    SESSION: 'no1tv_active_session_v1',
    TECHS: 'no1tv_technicians_v1',
    JOBS: 'no1tv_jobs_v1',
    SETTINGS: 'no1tv_settings_v1',
    INSTA_LEADS: 'no1tv_insta_leads_v1',
    LAST_LEAD_ID: 'no1tv_last_seen_lead_id_v1'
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

// --- Built-in Notification Sound (Web Audio API) ---
function playLeadAlertSound() {
    try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const now = ctx.currentTime;

        [880, 1174.66].forEach((freq, idx) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now + idx * 0.16);
            gain.gain.setValueAtTime(0.2, now + idx * 0.16);
            gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.16 + 0.35);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now + idx * 0.16);
            osc.stop(now + idx * 0.16 + 0.35);
        });
    } catch (e) {
        console.warn('Alert sound blocked until user interaction:', e);
    }
}

// --- Live Floating Lead Alert Banner (Admin & Technician) ---
function showLeadAlertPopup(lead) {
    if (!document.body) return;

    const existing = document.getElementById('no1tv-lead-alert-toast');
    if (existing) existing.remove();

    const toast = document.createElement('div');
    toast.id = 'no1tv-lead-alert-toast';
    toast.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        z-index: 999999;
        width: 330px;
        max-width: calc(100vw - 32px);
        background: #0f172a;
        color: #f8fafc;
        border: 2px solid #22c55e;
        border-radius: 12px;
        padding: 14px 16px;
        box-shadow: 0 12px 30px rgba(0, 0, 0, 0.35);
        font-family: system-ui, -apple-system, sans-serif;
    `;

    const cleanPhone = formatCleanPhone(lead.phone);
    toast.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <span style="background:#22c55e; color:#052e16; font-weight:700; font-size:12px; padding:3px 8px; border-radius:999px;">
                NEW LEAD ALERT
            </span>
            <button id="no1tv-close-alert" style="background:none; border:none; color:#94a3b8; font-size:18px; cursor:pointer; line-height:1;">&times;</button>
        </div>
        <div style="font-size:15px; font-weight:700; margin-bottom:4px;">${lead.customer_name || 'New Customer'}</div>
        <div style="font-size:13px; color:#cbd5e1; margin-bottom:4px;">
            <strong>${lead.tv_brand || 'TV'}</strong> &bull; ${lead.tv_service || 'Repair'}
        </div>
        <div style="font-size:12px; color:#94a3b8; margin-bottom:10px;">
            Problem: ${lead.tv_problem || 'Not specified'}
        </div>
        <div style="display:flex; gap:8px;">
            <a href="tel:+${cleanPhone}" style="flex:1; text-align:center; background:#2563eb; color:#fff; text-decoration:none; padding:7px 10px; border-radius:8px; font-size:13px; font-weight:600;">
                Call ${lead.phone || ''}
            </a>
            <button id="no1tv-dismiss-alert" style="background:#334155; color:#f8fafc; border:none; padding:7px 12px; border-radius:8px; font-size:13px; cursor:pointer;">
                OK
            </button>
        </div>
    `;

    document.body.appendChild(toast);
    document.getElementById('no1tv-close-alert').onclick = () => toast.remove();
    document.getElementById('no1tv-dismiss-alert').onclick = () => toast.remove();
}

// --- Supabase Insta Leads Sync ---
async function pullInstaLeads() {
    try {
        const res = await fetch(`${SUPABASE_URL}/rest/v1/insta_leads?select=*&order=id.desc&limit=100`, {
            method: 'GET',
            headers: {
                'apikey': SUPABASE_KEY,
                'Authorization': `Bearer ${SUPABASE_KEY}`
            }
        });
        if (!res.ok) return false;
        const leads = await res.json();
        if (!Array.isArray(leads)) return false;

        const prevSerialized = localStorage.getItem(STORE_KEYS.INSTA_LEADS);
        const newSerialized = JSON.stringify(leads);
        const changed = prevSerialized !== newSerialized;

        if (changed) {
            localStorage.setItem(STORE_KEYS.INSTA_LEADS, newSerialized);
        }

        if (leads.length > 0) {
            const latestLead = leads[0];
            const lastSeenId = Number(localStorage.getItem(STORE_KEYS.LAST_LEAD_ID) || 0);

            if (!lastSeenId) {
                // First load: baseline set karein taaki purani leads par alert na baje
                localStorage.setItem(STORE_KEYS.LAST_LEAD_ID, String(latestLead.id));
            } else if (Number(latestLead.id) > lastSeenId) {
                localStorage.setItem(STORE_KEYS.LAST_LEAD_ID, String(latestLead.id));

                // Sirf logged-in Admin ya Technician ko alert dikhayein
                const session = getSession();
                if (session && (session.role === 'admin' || session.role === 'technician')) {
                    playLeadAlertSound();
                    showLeadAlertPopup(latestLead);
                }

                // Dashboard UI ko auto-refresh signal bhejein
                window.dispatchEvent(new CustomEvent('no1tv:new-lead', { detail: latestLead }));
            }
        }

        if (changed) {
            window.dispatchEvent(new CustomEvent('no1tv:leads-updated', { detail: leads }));
        }
        return changed;
    } catch (err) {
        console.warn('Insta leads sync skipped:', err);
        return false;
    }
}

function getInstaLeads() {
    try {
        return JSON.parse(localStorage.getItem(STORE_KEYS.INSTA_LEADS)) || [];
    } catch (e) {
        return [];
    }
}

async function updateInstaLeadStatus(leadId, newStatus) {
    try {
        const res = await fetch(`${SUPABASE_URL}/rest/v1/insta_leads?id=eq.${leadId}`, {
            method: 'PATCH',
            headers: {
                'apikey': SUPABASE_KEY,
                'Authorization': `Bearer ${SUPABASE_KEY}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ status: newStatus })
        });
        if (res.ok) {
            const leads = getInstaLeads().map(l =>
                String(l.id) === String(leadId) ? { ...l, status: newStatus } : l
            );
            localStorage.setItem(STORE_KEYS.INSTA_LEADS, JSON.stringify(leads));
            window.dispatchEvent(new CustomEvent('no1tv:leads-updated', { detail: leads }));
            return true;
        }
        return false;
    } catch (err) {
        console.warn('Lead status update failed:', err);
        return false;
    }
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
    if (!localStorage.getItem(STORE_KEYS.INSTA_LEADS)) {
        localStorage.setItem(STORE_KEYS.INSTA_LEADS, JSON.stringify([]));
    }
    if (!localStorage.getItem(STORE_KEYS.SETTINGS)) {
        localStorage.setItem(STORE_KEYS.SETTINGS, JSON.stringify({
            upiId: '8700239344@ybl',
            merchantName: 'NO.1 TV REPAIR IN NOIDA',
            qrImageData: ''
        }));
    }

    // Page load hote hi cloud aur insta_leads sync karo
    pullAllFromCloud();
    pullInstaLeads();
    setInterval(pullAllFromCloud, 10000);
    setInterval(pullInstaLeads, 5000);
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
