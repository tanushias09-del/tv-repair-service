async function fetchTechAssignments(techId) {
  const { SUPABASE_URL } = window.TRIAL_CFG;
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/lead_assignments?tech_id=eq.${encodeURIComponent(techId)}&order=id.desc`,
    { headers: trialHeaders() }
  );
  return res.ok ? await res.json() : [];
}

async function fetchAllAssignments(limit = 30) {
  const { SUPABASE_URL } = window.TRIAL_CFG;
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/lead_assignments?order=id.desc&limit=${Number(limit) || 30}`,
    { headers: trialHeaders() }
  );
  return res.ok ? await res.json() : [];
}

async function updateCallConfirmation(assignmentId, callStatus) {
  const { SUPABASE_URL } = window.TRIAL_CFG;
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/lead_assignments?id=eq.${encodeURIComponent(assignmentId)}`,
    {
      method: 'PATCH',
      headers: trialHeaders({
        'Content-Type': 'application/json',
        Prefer: 'return=representation'
      }),
      body: JSON.stringify({
        call_status: callStatus,
        call_updated_at: new Date().toISOString()
      })
    }
  );
  return res.ok;
}

async function triggerServerDispatchNow() {
  const { SUPABASE_URL } = window.TRIAL_CFG;
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/auto_assign_trial_leads`, {
    method: 'POST',
    headers: trialHeaders({ 'Content-Type': 'application/json' }),
    body: '{}'
  });
  return res.ok ? await res.json() : 0;
}
