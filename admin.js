(async function () {
  const { db, esc, money, toast, isAdmin } = window.DR;
  const $ = s => document.querySelector(s);
  // The database rules are the real protection; this redirect just keeps visitors out of the screen.
  if (!(await isAdmin())) return location.replace("index.html#login");
  $("#app").hidden = false;

  const form = $("#product"), err = form.querySelector(".err");
  let products = [], editing = null, previewUrl = "";

  async function load() {
    const { data, error } = await db.from("products").select("*").order("created_at", { ascending: false });
    if (error) return toast("Could not load products: " + error.message);
    products = data;
    $("#n").textContent = data.length;
    $("#cats").innerHTML = [...new Set(["T-Shirts", "Beanies", "Caps", ...data.map(p => p.category)])].map(c => `<option value="${esc(c)}">`).join("");
    $("#list").innerHTML = data.map(p => `<li data-id="${esc(p.id)}"><img src="${esc(p.image_url)}" alt="">
      <div><b>${esc(p.name)}</b><br><small>${esc(p.category)} · ${money(p.price)} · ${p.available ? "Available" : "Out of stock"} · added ${new Date(p.created_at).toLocaleDateString()}</small></div>
      <div class="acts"><button data-a="edit">Edit</button><button data-a="stock">${p.available ? "Mark out of stock" : "Mark available"}</button><button data-a="del">Delete</button></div></li>`).join("")
      || `<li class="empty">No products yet. Add your first one.</li>`;
  }

  function reset() {
    editing = null; form.reset(); err.textContent = "";
    $("#preview").hidden = true; $("#cancel").hidden = true; $("#formTitle").textContent = "ADD PRODUCT";
  }

  // Shrinks large phone photos before upload.
  async function shrink(file) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error("Choose a JPG, PNG or WebP image.");
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, 1400 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    const x = c.getContext("2d"); x.fillStyle = "#e8e6e2"; x.fillRect(0, 0, c.width, c.height);
    x.drawImage(bmp, 0, 0, c.width, c.height);
    return new Promise(res => c.toBlob(res, "image/jpeg", .86));
  }
  const removeImage = path => path ? db.storage.from("products").remove([path]) : null;

  form.image.onchange = () => {
    const f = form.image.files[0]; if (!f) return;
    URL.revokeObjectURL(previewUrl); previewUrl = URL.createObjectURL(f);
    $("#preview").src = previewUrl; $("#preview").hidden = false;
  };

  form.onsubmit = async e => {
    e.preventDefault(); err.textContent = "";
    const btn = form.querySelector(".solid"), file = form.image.files[0], old = editing;
    const row = {
      name: form.elements.name.value.trim(), description: form.description.value.trim(),
      price: Number(form.price.value), category: form.category.value.trim(), available: form.available.checked
    };
    if (!row.name || !row.description || !row.category) return (err.textContent = "Fill in every field.");
    if (!old && !file) return (err.textContent = "Choose a product image.");
    btn.disabled = true; btn.textContent = "SAVING…";
    let path = null;
    try {
      if (file) {
        const blob = await shrink(file);
        path = crypto.randomUUID() + ".jpg";
        const up = await db.storage.from("products").upload(path, blob, { contentType: "image/jpeg" });
        if (up.error) throw up.error;
        row.image_path = path;
        row.image_url = db.storage.from("products").getPublicUrl(path).data.publicUrl;
      }
      const q = old ? db.from("products").update(row).eq("id", old.id) : db.from("products").insert(row);
      const { data, error } = await q.select();
      if (error) throw error;
      if (!data.length) throw new Error("Not saved. Log in again.");
      if (path && old) await removeImage(old.image_path);
      reset(); toast("Product saved"); await load();
    } catch (x) {
      await removeImage(path);
      err.textContent = x.message || "Could not save.";
    }
    btn.disabled = false; btn.textContent = "SAVE PRODUCT";
  };
  $("#cancel").onclick = reset;

  $("#list").onclick = async e => {
    const a = e.target.dataset.a; if (!a) return;
    const p = products.find(x => String(x.id) === e.target.closest("li").dataset.id);
    if (a === "edit") {
      reset(); editing = p;
      for (const k of ["name", "description", "price", "category"]) form.elements[k].value = p[k];
      form.available.checked = p.available;
      $("#preview").src = p.image_url; $("#preview").hidden = false; $("#cancel").hidden = false;
      $("#formTitle").textContent = "EDIT PRODUCT"; form.scrollIntoView();
    } else if (a === "stock") {
      const { data, error } = await db.from("products").update({ available: !p.available }).eq("id", p.id).select();
      if (error || !data.length) return toast("Could not update. Log in again.");
      await load();
    } else if (a === "del" && confirm(`Delete "${p.name}"? This cannot be undone.`)) {
      const { data, error } = await db.from("products").delete().eq("id", p.id).select();
      if (error || !data.length) return toast("Could not delete. Log in again.");
      await removeImage(p.image_path);
      if (editing?.id === p.id) reset();
      toast("Product deleted"); await load();
    }
  };

  $("#password").onsubmit = async e => {
    e.preventDefault();
    const f = e.target, out = f.querySelector(".err"); out.textContent = "";
    if (f.next.value !== f.again.value) return (out.textContent = "The new passwords do not match.");
    const { data } = await db.auth.getUser();
    const check = await db.auth.signInWithPassword({ email: data.user.email, password: f.current.value });
    if (check.error) return (out.textContent = "Current password is wrong.");
    const { error } = await db.auth.updateUser({ password: f.next.value });
    if (error) return (out.textContent = error.message);
    f.reset(); toast("Password changed");
  };

  $("#csv").onclick = async () => {
    const { data, error } = await db.from("subscribers").select("email,created_at").order("created_at");
    if (error) return toast("Could not load subscribers.");
    if (!data.length) return toast("No subscribers yet.");
    // Quote every cell and defuse spreadsheet formulas.
    const cell = v => `"${String(v).replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["email,joined\n" + data.map(r => cell(r.email) + "," + cell(r.created_at)).join("\n")], { type: "text/csv" }));
    a.download = "subscribers.csv"; a.click(); URL.revokeObjectURL(a.href);
  };

  $("#logout").onclick = async () => { await db.auth.signOut(); location.href = "index.html"; };
  await load();
})();
