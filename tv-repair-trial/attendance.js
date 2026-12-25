async function loadTechAttendanceRow(techId) {
  const { SUPABASE_URL, SUPABASE_ANON_KEY } = window.TRIAL_CFG;
  const today = new Date().toISOString().slice(0, 10);
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/tech_attendance?tech_id=eq.${encodeURIComponent(techId)}&select=*`,
    { headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` } }
  );
  const rows = res.ok ? await res.json() : [];
  const row = rows[0] || null;
  return {
    tech_id: techId,
    is_active: Boolean(row && row.is_active && row.attendance_date === today),
    attendance_date: today
  };
}

async function setTechAttendance(techId, techName, techPhone, isActive) {
  const { SUPABASE_URL, SUPABASE_ANON_KEY } = window.TRIAL_CFG;
  const today = new Date().toISOString().slice(0, 10);
  const res = await fetch(`${SUPABASE_URL}/rest/v1/tech_attendance?on_conflict=tech_id`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=representation'
    },
    body: JSON.stringify([{
      tech_id: techId,
      tech_name: techName || techId,
      tech_phone: techPhone || '',
      attendance_date: today,
      is_active: Boolean(isActive),
      updated_at: new Date().toISOString()
    }])
  });
  return res.ok;
}
