(function () {
  const C = window.DR_CONFIG;
  const connected = !!(C.SUPABASE_URL && C.SUPABASE_ANON_KEY);
  const db = connected ? window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY) : null;
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = n => "$" + (Number(n) % 1 ? Number(n).toFixed(2) : Number(n));
  function toast(msg) {
    let t = document.querySelector(".toast");
    if (!t) { t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); document.body.append(t); }
    t.textContent = msg; t.classList.add("on");
    clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("on"), 3000);
  }
  async function isAdmin() {
    if (!db) return false;
    const { data } = await db.auth.getSession();
    if (!data.session) return false;
    const r = await db.rpc("is_admin");
    return r.data === true;
  }
  window.DR = { C, db, connected, esc, money, toast, isAdmin };
})();
