function cleanTechId(val) {
  return String(val || '')
    .trim()
    .replace(/^@+/, '')
    .toLowerCase();
}

function istToday() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata'
  }).format(new Date());
}

function trialHeaders(extra = {}) {
  const cfg = window.TRIAL_CFG || {};
  const key = cfg.SUPABASE_ANON_KEY || '';
  return Object.assign(
    {
      apikey: key,
      Authorization: `Bearer ${key}`
    },
    extra
  );
}

async function loadTechAttendanceRow(techId) {
  const cfg = window.TRIAL_CFG || {};
  const cleanId = cleanTechId(techId);
  const today = istToday();

  if (!cfg.SUPABASE_URL || !cleanId) {
    return {
      tech_id: cleanId,
      is_active: false,
      attendance_date: today,
      row: null
    };
  }

  const url =
    `${cfg.SUPABASE_URL}/rest/v1/tech_attendance` +
    `?tech_id=eq.${encodeURIComponent(cleanId)}&select=*`;

  const res = await fetch(url, {
    method: 'GET',
    headers: trialHeaders()
  });

  const rows = res.ok ? await res.json() : [];
  const row = Array.isArray(rows) && rows[0] ? rows[0] : null;

  return {
    tech_id: cleanId,
    is_active: Boolean(row && row.is_active && row.attendance_date === today),
    attendance_date: today,
    row
  };
}

async function setTechAttendance(techId, techName, techPhone, isActive) {
  const cfg = window.TRIAL_CFG || {};
  const cleanId = cleanTechId(techId);
  const today = istToday();

  if (!cfg.SUPABASE_URL || !cleanId) {
    throw new Error('Missing SUPABASE_URL or valid techId');
  }

  const payload = [
    {
      tech_id: cleanId,
      tech_name: String(techName || cleanId).trim(),
      tech_phone: String(techPhone || '').trim(),
      attendance_date: today,
      is_active: Boolean(isActive),
      updated_at: new Date().toISOString()
    }
  ];

  const url = `${cfg.SUPABASE_URL}/rest/v1/tech_attendance?on_conflict=tech_id`;
  const res = await fetch(url, {
    method: 'POST',
    headers: trialHeaders({
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=representation'
    }),
    body: JSON.stringify(payload)
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`tech_attendance upsert failed (${res.status}): ${errText}`);
  }

  const rows = await res.json().catch(() => []);
  return Array.isArray(rows) && rows[0] ? rows[0] : payload[0];
}
