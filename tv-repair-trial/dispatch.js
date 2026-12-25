async function fetchTechAssignments(techId) {
  const { SUPABASE_URL, SUPABASE_ANON_KEY } = window.TRIAL_CFG;
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/lead_assignments?tech_id=eq.${encodeURIComponent(techId)}&order=id.desc`,
    { headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` } }
  );
  return res.ok ? await res.json() : [];
}

async function updateCallConfirmation(assignmentId, callStatus) {
  const { SUPABASE_URL, SUPABASE_ANON_KEY } = window.TRIAL_CFG;
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/lead_assignments?id=eq.${encodeURIComponent(assignmentId)}`,
    {
      method: 'PATCH',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
        Prefer: 'return=representation'
      },
      body: JSON.stringify({ call_status: callStatus, call_updated_at: new Date().toISOString() })
    }
  );
  return res.ok;
}
