// NO.1 TV REPAIR IN NOIDA - Cloud-Synced Portal Store, Device-Bound Auth & OneSignal Lock-Screen Push
const SUPABASE_URL = 'https://yvrirdnffoqjnbjmheha.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inl2cmlyZG5mZm9xam5iam1oZWhhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTgwMzc1NzcsImV4cCI6MjExMzYxMzU3N30.h0zYWUp4y3GJTRo-iWYBLAQUj4SVzk3Vs-IsbBwArvY';

const ONESIGNAL_APP_ID = '614c1403-39a8-47ea-994c-e5a1d272ffee';
const ONESIGNAL_API_KEY = 'os_v2_app_mfgbiazzvbd6vgkm4wq5e4x75zpgtj423zle625ot4ilm24dlvpxprvfo5gp3g6kjdsi3zscpo7pqx6jteceaiz64tgudmve24353ri';

const STORE_KEYS = {
    ADMIN_HASH: 'no1tv_admin_pass_hash_v2',
    SESSION: 'no1tv_active_session_v1',
    TECHS: 'no1tv_technicians_v1',
    JOBS: 'no1tv_jobs_v1',
    SETTINGS: 'no1tv_settings_v1',
    INSTA_LEADS: 'no1tv_insta_leads_v1',
    LAST_LEAD_ID: 'no1tv_last_seen_lead_id_v1',
    SEEN_TECH_JOBS: 'no1tv_seen_tech_jobs_v1',
    ADMIN_SEEN_JOB_STATES: 'no1tv_admin_seen_job_states_v1'
};

const SYNCED_KEYS = [
    STORE_KEYS.ADMIN_HASH,
    STORE_KEYS.TECHS,
    STORE_KEYS.JOBS,
    STORE_KEYS.SETTINGS
];

const DEVICE_KEY = 'no1tv_device_id_v1';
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

// --- OneSignal Web Push (Lock-Screen Notifications) ---
window.OneSignalDeferred = window.OneSignalDeferred || [];

function initOneSignalPush() {
    const session = getSession();
    if (!session) return;

    window.OneSignalDeferred.push(async function (OneSignal) {
        try {
            await OneSignal.init({
                appId: ONESIGNAL_APP_ID,
            });
            const externalId = session.role === 'admin' ? 'admin' : String(session.techId);
            await OneSignal.login(externalId);

            if (OneSignal.Notifications && !OneSignal.Notifications.permission) {
                OneSignal.Slidedown.promptPush();
            }
        } catch (err) {
            console.warn('OneSignal init skipped:', err);
        }
    });
}

async function sendPushNotification(targetIds, title, message, url = 'https://no1tvrepairservice.site/staff-login.html') {
    if (!Array.isArray(targetIds) || !targetIds.length) return;
    try {
        await fetch('https://api.onesignal.com/notifications', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Key ${ONESIGNAL_API_KEY}`
            },
            body: JSON.stringify({
                app_id: ONESIGNAL_APP_ID,
                include_aliases: { external_id: targetIds },
                target_channel: 'push',
                headings: { en: title },
                contents: { en: message },
                url: url
            })
        });
    } catch (err) {
        console.warn('Push notification failed:', err);
    }
}

// --- Photo Compression Helper ---
function compressImageFile(file, maxWidth = 800, quality = 0.6) {
    return new Promise((resolve, reject) => {
        if (!file) return reject(new Error('No file selected'));
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('File read failed'));
        reader.onload = (e) => {
            const img = new Image();
            img.onerror = () => reject(new Error('Invalid image'));
            img.onload = () => {
                let width = img.width;
                let height = img.height;
                if (width > maxWidth) {
                    height = Math.round((height * maxWidth) / width);
                    width = maxWidth;
                }
                const canvas = document.createElement('canvas');
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);
                resolve(canvas.toDataURL('image/jpeg', quality));
            };
            img.src = e.target.result;
        };
        reader.readAsDataURL(file);
    });
}

// --- Built-in Notification Sound ---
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
            gain.gain.setValueAtTime(0.22, now + idx * 0.16);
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

// --- Floating Alert Popup ---
function showAlertPopup({ badge, borderColor, badgeBg, title, subtitle, details, phone }) {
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
        border: 2px solid ${borderColor};
        border-radius: 12px;
        padding: 14px 16px;
        box-shadow: 0 12px 30px rgba(0, 0, 0, 0.35);
        font-family: system-ui, -apple-system, sans-serif;
    `;

    const cleanPhone = formatCleanPhone(phone);
    toast.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <span style="background:${badgeBg}; color:#052e16; font-weight:700; font-size:12px; padding:3px 8px; border-radius:999px;">
                ${badge}
            </span>
            <button id="no1tv-close-alert" style="background:none; border:none; color:#94a3b8; font-size:18px; cursor:pointer; line-height:1;">&times;</button>
        </div>
        <div style="font-size:15px; font-weight:700; margin-bottom:4px;">${title}</div>
        <div style="font-size:13px; color:#cbd5e1; margin-bottom:4px;">${subtitle}</div>
        <div style="font-size:12px; color:#94a3b8; margin-bottom:10px;">${details}</div>
        <div style="display:flex; gap:8px;">
            ${phone ? `<a href="tel:+${cleanPhone}" style="flex:1; text-align:center; background:#2563eb; color:#fff; text-decoration:none; padding:7px 10px; border-radius:8px; font-size:13px; font-weight:600;">Call ${phone}</a>` : ''}
            <button id="no1tv-dismiss-alert" style="background:#334155; color:#f8fafc; border:none; padding:7px 12px; border-radius:8px; font-size:13px; cursor:pointer;">OK</button>
        </div>
    `;

    document.body.appendChild(toast);
    document.getElementById('no1tv-close-alert').onclick = () => toast.remove();
    document.getElementById('no1tv-dismiss-alert').onclick = () => toast.remove();
}

// --- Supabase Insta Leads Sync (Alert ONLY for Admin) ---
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
                localStorage.setItem(STORE_KEYS.LAST_LEAD_ID, String(latestLead.id));
            } else if (Number(latestLead.id) > lastSeenId) {
                localStorage.setItem(STORE_KEYS.LAST_LEAD_ID, String(latestLead.id));

                const session = getSession();
                if (session && session.role === 'admin') {
                    playLeadAlertSound();
                    showAlertPopup({
                        badge: 'NEW LEAD ALERT',
                        borderColor: '#22c55e',
                        badgeBg: '#22c55e',
                        title: latestLead.customer_name || 'New Customer',
                        subtitle: `<strong>${latestLead.tv_brand || 'TV'}</strong> &bull; ${latestLead.tv_service || 'Repair'}`,
                        details: `Problem: ${latestLead.tv_problem || 'Not specified'}`,
                        phone: latestLead.phone || ''
                    });
                }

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

// --- Admin Live Alerts for Technician Pickup & Payment ---
function checkJobUpdatesForAdmin(session) {
    if (!session || session.role !== 'admin') return;
    const allJobs = getJobs();

    const currentStates = {};
    allJobs.forEach(j => { currentStates[j.id] = j.status; });

    const seenRaw = localStorage.getItem(STORE_KEYS.ADMIN_SEEN_JOB_STATES);
    if (!seenRaw) {
        localStorage.setItem(STORE_KEYS.ADMIN_SEEN_JOB_STATES, JSON.stringify(currentStates));
        return;
    }

    let prevStates = {};
    try { prevStates = JSON.parse(seenRaw) || {}; } catch (e) { prevStates = {}; }

    let latestEvent = null;

    for (const job of allJobs) {
        const prev = prevStates[job.id];
        if (prev && prev !== job.status) {
            if (job.status === 'VISITED_VERIFIED') {
                latestEvent = {
                    badge: 'PICKUP / VISIT VERIFIED',
                    borderColor: '#38bdf8',
                    badgeBg: '#38bdf8',
                    title: `${job.techName || 'Technician'} verified Visit OTP`,
                    subtitle: `<strong>${job.customerName}</strong> &bull; ${job.tvBrand}`,
                    details: `TV photo uploaded (${job.id})`,
                    phone: job.customerPhone || ''
                };
            } else if (job.status === 'COMPLETED') {
                latestEvent = {
                    badge: 'PAYMENT RECEIVED',
                    borderColor: '#10b981',
                    badgeBg: '#10b981',
                    title: `₹${job.amount || 0} Received (${job.paymentMethod || 'Paid'})`,
                    subtitle: `<strong>${job.customerName}</strong> &bull; Tech: ${job.techName || ''}`,
                    details: `Job ${job.id} completed & closed!`,
                    phone: job.customerPhone || ''
                };
            }
        }
    }

    localStorage.setItem(STORE_KEYS.ADMIN_SEEN_JOB_STATES, JSON.stringify(currentStates));

    if (latestEvent) {
        playLeadAlertSound();
        showAlertPopup(latestEvent);
    }
}

// --- Check Newly Assigned Jobs for Logged-in Technician ---
function checkNewAssignedJobsForTech(session) {
    if (!session || session.role !== 'technician') return;
    const allJobs = getJobs();
    const myJobs = allJobs.filter(j =>
        j.techId === session.techId ||
        j.technicianId === session.techId ||
        j.assignedTechId === session.techId
    );

    const seenRaw = localStorage.getItem(STORE_KEYS.SEEN_TECH_JOBS);
    if (!seenRaw) {
        localStorage.setItem(STORE_KEYS.SEEN_TECH_JOBS, JSON.stringify(myJobs.map(j => j.id)));
        return;
    }

    let seenIds = [];
    try { seenIds = JSON.parse(seenRaw) || []; } catch (e) { seenIds = []; }

    const newJobs = myJobs.filter(j => !seenIds.includes(j.id));
    if (newJobs.length > 0) {
        const latestJob = newJobs[newJobs.length - 1];
        localStorage.setItem(STORE_KEYS.SEEN_TECH_JOBS, JSON.stringify(myJobs.map(j => j.id)));

        playLeadAlertSound();
        showAlertPopup({
            badge: 'NEW JOB ASSIGNED',
            borderColor: '#38bdf8',
            badgeBg: '#38bdf8',
            title: latestJob.customerName || latestJob.customer_name || 'New Complaint',
            subtitle: `<strong>${latestJob.tvBrand || latestJob.tv_brand || 'TV'}</strong> &bull; ${latestJob.area || latestJob.address || 'Noida'}`,
            details: `Issue: ${latestJob.issue || latestJob.problem || latestJob.tv_problem || 'Check dashboard'}`,
            phone: latestJob.customerPhone || latestJob.phone || ''
        });

        window.dispatchEvent(new CustomEvent('no1tv:tech-job-assigned', { detail: latestJob }));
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
                } else {
                    checkNewAssignedJobsForTech(session);
                }
            } else if (session && session.role === 'admin') {
                checkJobUpdatesForAdmin(session);
            }
        }

        if (changed) {
            window.dispatchEvent(new CustomEvent('no1tv:cloud-updated'));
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

    initOneSignalPush();
    pullAllFromCloud();
    pullInstaLeads();
    setInterval(pullAllFromCloud, 5000);
    setInterval(pullInstaLeads, 5000);
}

initStore();

function getTechnicians() {
    try { return JSON.parse(localStorage.getItem(STORE_KEYS.TECHS)) || []; } catch (e) { return []; }
}

function saveTechnicians(list) {
    localStorage.setItem(STORE_KEYS.TECHS, JSON.stringify(list));
    pushKeyToCloud(STORE_KEYS.TECHS, list);
}

function getJobs() {
    try { return JSON.parse(localStorage.getItem(STORE_KEYS.JOBS)) || []; } catch (e) { return []; }
}

function saveJobs(list) {
    const prevJobs = getJobs();
    const prevMap = {};
    prevJobs.forEach(j => { prevMap[j.id] = j; });

    localStorage.setItem(STORE_KEYS.JOBS, JSON.stringify(list));
    pushKeyToCloud(STORE_KEYS.JOBS, list);

    // Auto-trigger OneSignal Lock-Screen Push Notifications
    for (const job of list) {
        const old = prevMap[job.id];
        if (!old && job.techId) {
            sendPushNotification(
                [String(job.techId)],
                'New TV Repair Job Assigned!',
                `${job.customerName} (${job.tvBrand}) - ${job.address}`,
                'https://no1tvrepairservice.site/technician.html'
            );
        } else if (old && old.status !== job.status) {
            if (job.status === 'VISITED_VERIFIED') {
                sendPushNotification(
                    ['admin'],
                    'Pickup / Visit Verified!',
                    `${job.techName} verified Visit OTP & uploaded TV photo for ${job.customerName}`,
                    'https://no1tvrepairservice.site/admin.html'
                );
            } else if (job.status === 'COMPLETED') {
                sendPushNotification(
                    ['admin'],
                    `Payment Received: ₹${job.amount || 0}`,
                    `${job.customerName} (${job.paymentMethod || 'Paid'}) by ${job.techName}`,
                    'https://no1tvrepairservice.site/admin.html'
                );
            }
        }
    }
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
        setDeviceSession({ role: 'admin', name: 'Super Admin' });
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
