window.SB_URL = "https://sdpmwhfbedrrwpvhgpof.supabase.co";
window.SB_KEY = "sb_publishable_AZq7srC6bTKo-h_D33jRWA_ui2YzHRg";

if (!window.supabase || !window.SB_URL || !window.SB_KEY) {
  throw new Error("Supabase SDK or configuration is missing.");
}

window.sb = window.supabase.createClient(window.SB_URL, window.SB_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true
  }
});

window.instantEmailSignIn = async function (email) {
  const res = await fetch(window.SB_URL + "/functions/v1/instant-auth", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "apikey": window.SB_KEY
    },
    body: JSON.stringify({ email })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.hashed_token) {
    throw new Error("AUTH_FAILED");
  }
  const { data: authData, error } = await window.sb.auth.verifyOtp({
    token_hash: data.hashed_token,
    type: "magiclink"
  });
  if (error) throw error;
  return { user: authData.user, isNew: Boolean(data.is_new) };
};

window.getAuthedProfile = async function () {
  const { data: { user }, error } = await window.sb.auth.getUser();
  if (error || !user) return { user: null, profile: null };
  const { data: profile } = await window.sb
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();
  return { user, profile };
};

// Lightweight non-blocking visitor counter (excludes admin.html)
(function trackSiteVisit() {
  try {
    const p = location.pathname || "/";
    if (p.includes("admin")) return;
    let vid = localStorage.getItem("cm_vid");
    if (!vid) {
      vid = (window.crypto && crypto.randomUUID)
        ? crypto.randomUUID()
        : (Math.random().toString(36).slice(2) + Date.now().toString(36));
      localStorage.setItem("cm_vid", vid);
    }
    fetch(window.SB_URL + "/rest/v1/rpc/track_visit", {
      method: "POST",
      keepalive: true,
      headers: {
        "Content-Type": "application/json",
        "apikey": window.SB_KEY
      },
      body: JSON.stringify({
        p_visitor_id: vid,
        p_page: p,
        p_referrer: document.referrer || ""
      })
    }).catch(() => {});
  } catch {}
})();
