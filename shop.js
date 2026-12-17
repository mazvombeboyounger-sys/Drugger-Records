(function () {
  const { C, db, connected, esc, money, toast, isAdmin } = window.DR;
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Shown only until Supabase is connected. Prices are samples.
  const PREVIEW = [
    { id: "p1", name: "Skyline Long Sleeve", category: "T-Shirts", price: 20, available: true, image_url: "shirt.jpg", description: "White long sleeve with the Drugger Records Harare skyline print." },
    { id: "p2", name: "MAGA Camo Beanie", category: "Beanies", price: 10, available: true, image_url: "beanie.jpg", description: "Camo knit beanie, Making Africa Great Again embroidery." },
    { id: "p3", name: "MAGA Camo Cap", category: "Caps", price: 12, available: true, image_url: "cap.jpg", description: "Five panel camo cap with badge and Making Africa Great Again front." }
  ];

  let products = [], loaded = false, category = "All", query = "";
  let cart = {};
  try { cart = JSON.parse(localStorage.getItem("dr_cart")) || {}; } catch (e) {}
  const save = () => { try { localStorage.setItem("dr_cart", JSON.stringify(cart)); } catch (e) {} };
  const find = id => products.find(p => String(p.id) === String(id));

  async function load() {
    if (!connected) {
      products = PREVIEW; loaded = true;
      notice("Preview mode: the prices shown are samples. Connect Supabase to go live.");
      return true;
    }
    const { data, error } = await db.from("products").select("*").order("created_at", { ascending: true });
    if (error) { notice("Products could not be loaded. Check your connection and refresh."); return false; }
    products = data; loaded = true; return true;
  }
  const notice = t => { $("#notice").textContent = t; $("#notice").hidden = false; };

  function render() {
    const cats = ["All", ...new Set(products.map(p => p.category))];
    if (!cats.includes(category) && !["T-Shirts", "Beanies", "Caps"].includes(category)) category = "All";
    $("#chips").innerHTML = cats.map(c => `<button class="${c === category ? "on" : ""}" data-cat="${esc(c)}">${esc(c)}</button>`).join("");
    const list = products.filter(p => (category === "All" || p.category === category) &&
      (p.name + " " + p.description + " " + p.category).toLowerCase().includes(query));
    $("#grid").innerHTML = list.map((p, i) => `
      <article class="card ${p.available ? "" : "out"}" data-id="${esc(p.id)}" style="--i:${i}">
        <button class="pic" data-view aria-label="View ${esc(p.name)}"><img src="${esc(p.image_url)}" alt="${esc(p.name)}" loading="lazy"><span class="badge">${p.available ? "NEW" : "OUT OF STOCK"}</span></button>
        <div class="num">${String(i + 1).padStart(2, "0")}.</div>
        <h3>${esc(p.name)}</h3>
        <p>${esc(p.description)}</p>
        <b class="price">${money(p.price)}</b>
        <button class="btn" data-add ${p.available ? "" : "disabled"}>${p.available ? "ADD TO CART" : "OUT OF STOCK"}</button>
      </article>`).join("") || `<p class="empty">${products.length ? "No products match." : "No products yet. Check back soon."}</p>`;
  }

  // Drop deleted or sold-out items, so the total only ever counts what can be bought.
  function prune() {
    if (!loaded) return [];
    const gone = Object.keys(cart).filter(id => !find(id) || !find(id).available);
    gone.forEach(id => delete cart[id]);
    if (gone.length) save();
    return gone;
  }

  function renderCart() {
    const ids = Object.keys(cart).filter(find);
    let total = 0, count = 0;
    $("#lines").innerHTML = ids.map(id => {
      const p = find(id), q = cart[id]; total += p.price * q; count += q;
      return `<li data-id="${esc(id)}"><img src="${esc(p.image_url)}" alt=""><div><h4>${esc(p.name)}</h4><span>${money(p.price)}</span>
        <div class="qty"><button data-q="-1" aria-label="Decrease">−</button><b>${q}</b><button data-q="1" aria-label="Increase">+</button></div></div>
        <button class="rm" data-rm>Remove</button></li>`;
    }).join("") || `<li class="empty">Your cart is empty.</li>`;
    $("#total").textContent = money(Math.round(total * 100) / 100);
    $("#count").textContent = count;
    $("#checkout").disabled = !count;
  }

  function add(id, from) {
    const p = find(id);
    if (!p || !p.available) return toast("That item is out of stock.");
    cart[id] = Math.min((cart[id] || 0) + 1, 99); save(); renderCart();
    toast(p.name + " added to cart");
    const b = $("#count"); b.classList.remove("bump"); void b.offsetWidth; b.classList.add("bump");
    if (from && !calm) {
      const a = from.getBoundingClientRect(), z = $("#cartBtn").getBoundingClientRect(), f = from.cloneNode();
      f.className = "fly"; Object.assign(f.style, { left: a.left + "px", top: a.top + "px", width: a.width + "px" });
      document.body.append(f);
      f.animate([{ transform: "none", opacity: 1 }, { transform: `translate(${z.left - a.left - a.width / 2}px,${z.top - a.top - a.height / 2}px) scale(.05)`, opacity: .3 }],
        { duration: 700, easing: "cubic-bezier(.6,0,.3,1)" }).onfinish = () => f.remove();
    }
  }

  function message() {
    const ids = Object.keys(cart).filter(find);
    let total = 0;
    const rows = ids.map((id, i) => {
      const p = find(id); total += p.price * cart[id];
      return `${i + 1}. ${p.name} – Quantity: ${cart[id]} – Price: ${money(p.price)}`;
    });
    return `Hello Drugger Records! I would like to place an order.\n\nMY ORDER:\n\n${rows.join("\n")}\n\nTOTAL: ${money(Math.round(total * 100) / 100)}\n\nPlease assist me with completing my purchase.`;
  }

  async function checkout() {
    const btn = $("#checkout"); btn.disabled = true;
    const before = JSON.stringify(Object.keys(cart).map(id => [id, find(id)?.price]));
    // Re-read prices and stock just before ordering.
    if (!(await load())) { btn.disabled = false; return toast("Could not confirm prices. Please try again."); }
    const gone = prune(); render(); renderCart();
    if (gone.length || before !== JSON.stringify(Object.keys(cart).map(id => [id, find(id)?.price])))
      return toast("Your cart changed (price or stock). Please review it, then check out.");
    if (!Object.keys(cart).length) return;
    location.href = `https://wa.me/${C.WHATSAPP}?text=${encodeURIComponent(message())}`;
  }

  function drawer(open) {
    $("#drawer").classList.toggle("open", open); $("#drawer").inert = !open;
    $("#shade").hidden = !open; document.body.classList.toggle("lock", open);
  }

  function view(id) {
    const p = find(id); if (!p) return;
    $("#detailBody").innerHTML = `<img src="${esc(p.image_url)}" alt="${esc(p.name)}"><div data-id="${esc(p.id)}">
      <small>${esc(p.category)}</small><h2>${esc(p.name)}</h2><p>${esc(p.description)}</p><b class="price">${money(p.price)}</b>
      <p class="stock">${p.available ? "Available" : "Out of stock"}</p>
      <button class="btn solid" data-add ${p.available ? "" : "disabled"}>${p.available ? "ADD TO CART" : "OUT OF STOCK"}</button></div>`;
    $("#detail").showModal();
  }

  function filter(c) { category = c; render(); }

  // Events
  document.addEventListener("click", e => {
    const el = e.target;
    const id = el.closest("[data-id]")?.dataset.id;
    if (el.closest("[data-add]")) add(id, el.closest(".card")?.querySelector("img") || $("#detailBody img"));
    else if (el.closest("[data-view]")) view(id);
    else if (el.closest("[data-q]")) {
      cart[id] = Math.min(cart[id] + Number(el.closest("[data-q]").dataset.q), 99);
      if (cart[id] < 1) delete cart[id];
      save(); renderCart();
    } else if (el.closest("[data-rm]")) { delete cart[id]; save(); renderCart(); }
    else if (el.closest("[data-cat]")) filter(el.closest("[data-cat]").dataset.cat);
    else if (el.closest("[data-close]")) drawer(false);
    else if (el.closest("[data-shut]")) el.closest("dialog").close();
    else if (el.tagName === "DIALOG") el.close();
  });
  $("#cartBtn").onclick = () => drawer(true);
  $("#shade").onclick = () => drawer(false);
  addEventListener("keydown", e => { if (e.key === "Escape") drawer(false); });
  $("#checkout").onclick = checkout;

  $("#searchBtn").onclick = () => { const f = $("#search"); f.hidden = !f.hidden; if (!f.hidden) f.querySelector("input").focus(); };
  $("#search").onsubmit = e => { e.preventDefault(); $("#shop").scrollIntoView(); };
  $("#search input").oninput = e => { query = e.target.value.trim().toLowerCase(); category = "All"; render(); };

  $(".burger").onclick = () => { const o = $(".nav").classList.toggle("menu"); $(".burger").setAttribute("aria-expanded", o); };
  $$(".links a").forEach(a => a.addEventListener("click", () => $(".nav").classList.remove("menu")));

  $("#loginBtn").onclick = async () => {
    if (await isAdmin()) return (location.href = "admin.html");
    $("#emailRow").hidden = !!C.ADMIN_EMAIL;
    $("#emailRow input").required = !C.ADMIN_EMAIL;
    $("#login").showModal();
  };
  $("#loginForm").onsubmit = async e => {
    e.preventDefault();
    const f = e.target, err = f.querySelector(".err"), btn = f.querySelector(".btn");
    err.textContent = "";
    if (!connected) return (err.textContent = "Admin login is switched off until Supabase is connected. See README.");
    btn.disabled = true;
    const { error } = await db.auth.signInWithPassword({ email: C.ADMIN_EMAIL || f.email.value, password: f.password.value });
    btn.disabled = false;
    if (error) return (err.textContent = "Login failed. Check your password.");
    if (!(await isAdmin())) { await db.auth.signOut(); return (err.textContent = "This account is not an administrator."); }
    location.href = "admin.html";
  };

  $("#sub").onsubmit = async e => {
    e.preventDefault();
    const email = e.target.querySelector("input").value.trim().toLowerCase();
    if (!connected) return toast("Sign-ups start once Supabase is connected.");
    const { error } = await db.from("subscribers").insert({ email });
    if (error && error.code !== "23505") return toast("Could not subscribe. Please try again.");
    e.target.reset(); toast("You're on the list.");
  };

  // Hero slideshow
  const SIDE = [
    ["SKYLINE LONG SLEEVE", "White / Black", "look1.jpg"],
    ["MAGA CAMO BEANIE", "Woodland camo", "look2.jpg"],
    ["MAGA CAMO CAP", "Woodland camo", "look6.jpg"]
  ];
  const slides = $$(".slide"), dots = $$(".dots button");
  let at = 0, timer;
  function go(i) {
    at = i;
    slides.forEach((s, n) => s.classList.toggle("on", n === i));
    dots.forEach((d, n) => d.classList.toggle("on", n === i));
    $("#sideName").textContent = SIDE[i][0]; $("#sideColour").textContent = SIDE[i][1]; $("#sideImg").src = SIDE[i][2];
    const s = $(".hero-side"); s.classList.remove("swap"); void s.offsetWidth; s.classList.add("swap");
  }
  const play = () => { clearInterval(timer); if (!calm) timer = setInterval(() => go((at + 1) % 3), 5000); };
  dots.forEach((d, i) => d.onclick = () => { go(i); play(); });
  play();
  $("#sideMore").onclick = () => {
    const cat = ["T-Shirts", "Beanies", "Caps"][at];
    const p = products.find(x => x.category === cat);
    p ? view(p.id) : $("#shop").scrollIntoView();
  };

  $$("#strip button").forEach(b => b.onclick = () => {
    $("#detailBody").innerHTML = `<img class="full" src="${b.firstElementChild.getAttribute("src")}" alt="${esc(b.firstElementChild.alt)}">`;
    $("#detail").showModal();
  });

  // Scroll reveals, active nav link, parallax
  const io = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) { x.target.classList.add("in"); io.unobserve(x.target); } }), { threshold: .1 });
  $$(".reveal").forEach((el, i) => { el.style.setProperty("--i", i % 6); io.observe(el); });
  const spy = new IntersectionObserver(es => es.forEach(x => {
    if (x.isIntersecting) $$(".links a").forEach(a => a.classList.toggle("on", a.hash === "#" + x.target.id));
  }), { rootMargin: "-40% 0px -55% 0px" });
  ["home", "shop", "lookbook", "about", "contact"].forEach(id => spy.observe(document.getElementById(id)));
  if (!calm) addEventListener("pointermove", e => {
    $(".hero-art").style.translate = `${(e.clientX / innerWidth - .5) * -14}px ${(e.clientY / innerHeight - .5) * -8}px`;
  });

  $("#year").textContent = new Date().getFullYear();
  $("#waLink").href = `https://wa.me/${C.WHATSAPP}`;
  const social = Object.entries(C.SOCIAL || {}).filter(([, u]) => /^https:\/\//.test(u));
  $("#social").innerHTML = social.map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>`).join("") +
    `<a href="https://wa.me/${esc(C.WHATSAPP)}" target="_blank" rel="noopener">WhatsApp</a>`;

  renderCart();
  load().then(() => { render(); prune(); renderCart(); });
  if (location.hash === "#login") $("#loginBtn").click();
})();
