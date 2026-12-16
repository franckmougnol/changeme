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
  const cleanEmail = String(email || "").trim().toLowerCase();
  const res = await fetch(window.SB_URL + "/functions/v1/instant-auth", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "apikey": window.SB_KEY
    },
    body: JSON.stringify({ email: cleanEmail })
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
  try {
    if (authData?.user?.email) localStorage.setItem("cm_remember_email", authData.user.email);
  } catch {}
  return { user: authData.user, isNew: Boolean(data.is_new) };
};

window.signOutClean = async function () {
  try {
    localStorage.removeItem("cm_remember_email");
  } catch {}
  await window.sb.auth.signOut().catch(() => {});
};

window.getAuthedProfile = async function (allowAutoRestore = true) {
  let user = null;

  // 1. Read persisted session first (instant + triggers auto-refresh if needed)
  try {
    const { data: { session } } = await window.sb.auth.getSession();
    if (session && session.user) {
      user = session.user;
    }
  } catch {}

  // 2. Fallback to live getUser()
  if (!user) {
    try {
      const { data: { user: liveUser } } = await window.sb.auth.getUser();
      if (liveUser) user = liveUser;
    } catch {}
  }

  // 3. Silent device auto-recognition if session expired but browser remembers this user
  if (!user && allowAutoRestore) {
    try {
      const remembered = (localStorage.getItem("cm_remember_email") || "").trim();
      if (remembered && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(remembered)) {
        const restored = await window.instantEmailSignIn(remembered);
        if (restored && restored.user) user = restored.user;
      }
    } catch {}
  }

  if (!user) return { user: null, profile: null };

  try {
    if (user.email) localStorage.setItem("cm_remember_email", user.email);
  } catch {}

  let profile = null;
  try {
    const { data } = await window.sb
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle();
    profile = data || null;
  } catch {}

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
