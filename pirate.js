// ===== Global Pirate UI =====
const $ = (id) => document.getElementById(id);

function showToast(text){
  const t = $("toast");
  if(!t) return;
  t.textContent = text;
  t.classList.add("on");
  setTimeout(() => t.classList.remove("on"), 1400);
}

function beep(){
  try{
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "square";
    o.frequency.value = 880;
    g.gain.value = 0.04;
    o.connect(g); g.connect(ctx.destination);
    o.start();
    setTimeout(() => { o.stop(); ctx.close(); }, 90);
  }catch(e){}
}

function addLog(logEl, line, cls){
  if(!logEl) return;
  const div = document.createElement("div");
  div.textContent = line;
  if (cls) div.className = cls;
  logEl.appendChild(div);
  logEl.scrollTop = logEl.scrollHeight;
}

function randHex(n){
  const chars = "0123456789abcdef";
  let s = "";
  for (let i=0;i<n;i++) s += chars[Math.floor(Math.random()*chars.length)];
  return s;
}

function fakeHash(input){
  let h = 0;
  for (let i=0;i<input.length;i++){
    h = (h * 31 + input.charCodeAt(i)) >>> 0;
  }
  return ("00000000" + h.toString(16)).slice(-8);
}

function setStatus(text){
  const p = $("statusPill");
  if(p) p.textContent = text;
}

// ===== BOOST button =====
function initBoost(){
  const btn = $("btnBoost");
  if(!btn) return;
  btn.addEventListener("click", () => {
    document.documentElement.style.setProperty("--brand2", "var(--toxic)");
    showToast("BOOST: toxic green ⚡");
    beep();
    setTimeout(() => {
      document.documentElement.style.setProperty("--brand2", "#00d4ff");
    }, 1400);
  });
}

// ===== Forms =====
// If you want REAL reception:
// - Put a real endpoint in data-endpoint on the form
// - Example: data-endpoint="YOUR_ENDPOINT_URL"
async function sendToEndpoint(endpoint, dataObj){
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(dataObj)
  });
  if(!res.ok) throw new Error("HTTP " + res.status);
  return true;
}

function initPirateForms(){
  const forms = document.querySelectorAll("form[data-pirate-form]");
  forms.forEach(form => {
    const logEl = form.querySelector(".log");
    const errorBox = $("errorBox");
    const sendBtn = form.querySelector("button[type='submit']");
    const resetBtn = form.querySelector("button[type='reset']");
    const endpoint = form.getAttribute("data-endpoint"); // optional

    if(logEl) addLog(logEl, "[boot] pirate form ready • encryption: standby • channel: 13", "muted");

    function showError(msg){
      if(errorBox){
        errorBox.style.display = "block";
        errorBox.textContent = msg;
      }
      showToast("Erreur: " + msg);
      if(logEl) addLog(logEl, "[err] " + msg, "bad");
      beep();
    }
    function clearError(){
      if(errorBox){
        errorBox.style.display = "none";
        errorBox.textContent = "";
      }
    }

    if(resetBtn){
      resetBtn.addEventListener("click", () => {
        clearError();
        if(logEl) addLog(logEl, "[ui] form reset", "muted");
        showToast("Formulaire effacé 🧼");
      });
    }

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      clearError();

      // Basic validation using required/minlength
      const requiredFields = form.querySelectorAll("[required]");
      for(const f of requiredFields){
        if(!f.value || (f.minLength > 0 && f.value.trim().length < f.minLength)){
          const label = form.querySelector(`label[for="${f.id}"]`);
          const name = label ? label.textContent : (f.name || "champ");
          return showError(`Vérifie: ${name}`);
        }
      }

      setStatus("TX...");
      if(sendBtn){
        sendBtn.classList.add("loading");
        sendBtn.dataset.oldText = sendBtn.textContent;
        sendBtn.innerHTML = '<span class="spinner" aria-hidden="true"></span>Envoi...';
      }
      beep();

      const ticket = "LBP-" + randHex(6).toUpperCase();
      const key = "K-" + randHex(8);

      // Collect values
      const data = {};
      const inputs = form.querySelectorAll("input, select, textarea");
      inputs.forEach(el => {
        if(!el.name && !el.id) return;
        const k = el.name || el.id;

        if(el.type === "checkbox"){
          data[k] = data[k] || [];
          if(el.checked) data[k].push(el.value || "on");
        } else if(el.type === "radio"){
          if(el.checked) data[k] = el.value;
        } else if(el.type === "file"){
          // files not sent via JSON here (keep fake)
          data[k] = el.files && el.files[0] ? el.files[0].name : "";
        } else {
          data[k] = el.value;
        }
      });

      const payload = JSON.stringify(data);
      const sig = fakeHash(payload + key);

      if(logEl){
        addLog(logEl, `[sec] key rotation -> ${key}`, "muted");
        addLog(logEl, `[sec] encrypt(payload) -> AES-256-GCM (fake)`, "muted");
        addLog(logEl, `[sec] signature -> ${sig}`, "muted");
        addLog(logEl, `[tx] channel=13 • packet=${ticket}`, "ok");
      }

      try{
        // Real send (optional)
        if(endpoint && endpoint !== "YOUR_ENDPOINT_URL"){
          await sendToEndpoint(endpoint, { ticket, sig, data });
          if(logEl) addLog(logEl, `[net] POST ${endpoint} OK`, "ok");
        } else {
          // Fake delay
          await new Promise(r => setTimeout(r, 900));
        }

        if(logEl) addLog(logEl, `[rx] ACK received • ticket=${ticket}`, "ok");
        showToast(`Envoyé ✅ Ticket: ${ticket}`);
        setStatus("OK");
        form.reset();
      }catch(err){
        if(logEl) addLog(logEl, `[net] FAIL -> ${String(err.message || err)}`, "bad");
        showError("Envoi réel impossible (endpoint non configuré ou erreur réseau).");
        setStatus("FAIL");
      } finally {
        if(sendBtn){
          sendBtn.classList.remove("loading");
          sendBtn.textContent = sendBtn.dataset.oldText || "Envoyer";
        }
        setTimeout(() => setStatus("IDLE"), 1200);
      }
    });
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initBoost();
  initPirateForms();
});
