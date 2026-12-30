const DB_NAME = "guardaroba_db";
const DB_VERSION = 3;
const STORE_CAPI = "capi";
const STORE_OUTFIT = "outfit_preferiti";
const PREF_KEY = "guardaroba_prefs_v1";

const REPARTI = [
  { id: "maglie", label: "Maglie" },
  { id: "camicie", label: "Camicie" },
  { id: "vestiti", label: "Vestiti" },
  { id: "pantaloni", label: "Pantaloni" },
  { id: "gonne", label: "Gonne" },
  { id: "giacche", label: "Giacche / Felpe" },
  { id: "scarpe", label: "Scarpe" },
  { id: "accessori", label: "Accessori" }
];

const TONI_AVATAR = {
  chiaro: ["#e8d5c8", "#d5bca9"],
  medio: ["#d6ae8d", "#b88a65"],
  scuro: ["#8f6448", "#6c4832"],
  neutro: ["#dce2eb", "#c3ccd8"]
};

const ETICHETTE_STAGIONE = {
  estate: "Estate",
  inverno: "Inverno",
  "mezze-stagioni": "Mezze stagioni",
  tutte: "Tutte le stagioni"
};

const ETICHETTE_OCCASIONE = {
  casual: "Casual",
  lavoro: "Lavoro",
  sera: "Uscita di sera"
};

const COLORI_SERA = new Set(["nero", "bordeaux", "blu", "grigio", "rosso", "verde"]);
const CATEGORIE_SOPRA = new Set(["maglie", "camicie"]);
const CATEGORIE_SOTTO = new Set(["pantaloni", "gonne"]);
const NEUTRI = new Set(["bianco", "nero", "grigio", "beige", "marrone", "panna", "avorio"]);

// Elementi UI
const btnEsporta = document.getElementById("btn-esporta");
const inputImporta = document.getElementById("input-importa");
const btnTema = document.getElementById("btn-tema");

const form = document.getElementById("capo-form");
const formTitolo = document.getElementById("form-titolo");
const capoIdInput = document.getElementById("capo-id");
const nomeInput = document.getElementById("nome");
const categoriaSelect = document.getElementById("categoria");
const coloreInput = document.getElementById("colore");
const stagioneSelect = document.getElementById("stagione");
const occasioneSelect = document.getElementById("occasione");
const fotoInput = document.getElementById("foto");
const btnSalvaCapo = document.getElementById("btn-salva-capo");
const btnAnnullaModifica = document.getElementById("btn-annulla-modifica");

const filtroStagioneSelect = document.getElementById("filtro-stagione");
const filtroOccasioneSelect = document.getElementById("filtro-occasione");
const btnResetFiltri = document.getElementById("btn-reset-filtri");

const schedeEl = document.getElementById("schede-reparti");
const armadioEl = document.getElementById("armadio-contenitore");
const btnSvuotaArmadio = document.getElementById("btn-svuota-armadio");

const tonoSelect = document.getElementById("tono-avatar");
const pelleStop1 = document.getElementById("pelle-stop-1");
const pelleStop2 = document.getElementById("pelle-stop-2");

const slotTop = document.querySelector(".slot-top");
const slotOuter = document.querySelector(".slot-outer");
const slotBottom = document.querySelector(".slot-bottom");
const slotDress = document.querySelector(".slot-dress");
const slotShoes = document.querySelector(".slot-shoes");

const imgTop = document.getElementById("img-top");
const imgOuter = document.getElementById("img-outer");
const imgBottom = document.getElementById("img-bottom");
const imgDress = document.getElementById("img-dress");
const imgShoesL = document.getElementById("img-shoes-l");
const imgShoesR = document.getElementById("img-shoes-r");

const outfitAttivoEl = document.getElementById("outfit-attivo");
const accessorioAttivoEl = document.getElementById("accessorio-attivo");
const richiestaSelect = document.getElementById("richiesta-tipo");
const btnSuggerisci = document.getElementById("btn-suggerisci");
const btnAltraIdea = document.getElementById("btn-altra-idea");
const btnSvuota = document.getElementById("btn-svuota");
const nomeOutfitInput = document.getElementById("nome-outfit");
const btnSalvaOutfit = document.getElementById("btn-salva-outfit");
const consiglioEl = document.getElementById("consiglio");

const conteggioOutfitEl = document.getElementById("conteggio-outfit");
const listaOutfitEl = document.getElementById("lista-outfit");

let db = null;
let capi = [];
let outfitSalvati = [];
let ultimiCandidati = [];
let indiceIdea = 0;

let repartoAttivo = "tutti";
let filtroStagione = "tutte";
let filtroOccasione = "tutte";
let outfit = { top: null, outer: null, bottom: null, dress: null, shoes: null, extra: null };

function etichettaReparto(id) {
  return REPARTI.find((r) => r.id === id)?.label || id;
}

function normalizzaCapo(capo) {
  return {
    ...capo,
    stagione: capo.stagione || "mezze-stagioni",
    occasione: capo.occasione || "casual"
  };
}

function caricaPrefs() {
  try {
    return JSON.parse(localStorage.getItem(PREF_KEY) || "{}");
  } catch {
    return {};
  }
}

function salvaPrefs(prefs) {
  localStorage.setItem(PREF_KEY, JSON.stringify(prefs));
}

function applicaPrefs() {
  const prefs = caricaPrefs();
  const scuro = Boolean(prefs.dark);
  document.body.classList.toggle("dark", scuro);
  btnTema.textContent = scuro ? "Tema chiaro" : "Tema scuro";

  const tono = TONI_AVATAR[prefs.tono] ? prefs.tono : "chiaro";
  tonoSelect.value = tono;
  const [c1, c2] = TONI_AVATAR[tono];
  pelleStop1.setAttribute("stop-color", c1);
  pelleStop2.setAttribute("stop-color", c2);
}

function passaFiltriExtra(capo) {
  const c = normalizzaCapo(capo);
  const okStagione =
    filtroStagione === "tutte" || c.stagione === filtroStagione || c.stagione === "tutte";
  const okOccasione = filtroOccasione === "tutte" || c.occasione === filtroOccasione;
  return okStagione && okOccasione;
}

// IndexedDB
function apriDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const database = req.result;
      if (!database.objectStoreNames.contains(STORE_CAPI)) {
        database.createObjectStore(STORE_CAPI, { keyPath: "id" });
      }
      if (!database.objectStoreNames.contains(STORE_OUTFIT)) {
        database.createObjectStore(STORE_OUTFIT, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function leggiStore(storeName) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readonly");
    const req = tx.objectStore(storeName).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

function putStore(storeName, record) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    tx.objectStore(storeName).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function deleteStore(storeName, id) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    tx.objectStore(storeName).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function clearStore(storeName) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    tx.objectStore(storeName).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function comprimiFoto(file, maxLato = 600, qualita = 0.78) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Impossibile leggere l'immagine"));
      img.onload = () => {
        const scala = Math.min(1, maxLato / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scala);
        canvas.height = Math.round(img.height * scala);
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", qualita));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function impostaImmagine(el, capo) {
  if (capo?.foto) el.setAttribute("href", capo.foto);
  else el.removeAttribute("href");
}

function aggiornaAvatar() {
  const haVestito = Boolean(outfit.dress?.foto);

  impostaImmagine(imgDress, outfit.dress);
  slotDress.classList.toggle("attivo", haVestito);

  impostaImmagine(imgTop, haVestito ? null : outfit.top);
  slotTop.classList.toggle("attivo", !haVestito && Boolean(outfit.top?.foto));

  impostaImmagine(imgOuter, outfit.outer);
  slotOuter.classList.toggle("attivo", Boolean(outfit.outer?.foto));

  impostaImmagine(imgBottom, haVestito ? null : outfit.bottom);
  slotBottom.classList.toggle("attivo", !haVestito && Boolean(outfit.bottom?.foto));

  impostaImmagine(imgShoesL, outfit.shoes);
  impostaImmagine(imgShoesR, outfit.shoes);
  slotShoes.classList.toggle("attivo", Boolean(outfit.shoes?.foto));

  const pezzi = [outfit.dress, outfit.top, outfit.outer, outfit.bottom, outfit.shoes].filter(Boolean);
  outfitAttivoEl.textContent = pezzi.length
    ? "Indossato: " + pezzi.map((p) => p.nome).join(" · ")
    : "Nessun capo indossato";

  if (outfit.extra) {
    accessorioAttivoEl.textContent = `Accessorio: ${outfit.extra.nome}`;
    accessorioAttivoEl.hidden = false;
  } else {
    accessorioAttivoEl.hidden = true;
  }
}

function indossaCapo(capo) {
  if (capo.categoria === "vestiti") {
    outfit.dress = capo;
    outfit.top = null;
    outfit.bottom = null;
  } else if (CATEGORIE_SOPRA.has(capo.categoria)) {
    outfit.dress = null;
    outfit.top = capo;
  } else if (capo.categoria === "giacche") {
    outfit.outer = capo;
  } else if (CATEGORIE_SOTTO.has(capo.categoria)) {
    outfit.dress = null;
    outfit.bottom = capo;
  } else if (capo.categoria === "scarpe") {
    outfit.shoes = capo;
  } else {
    outfit.extra = capo;
  }
  aggiornaAvatar();
}

function iniziaModifica(capo) {
  capoIdInput.value = capo.id;
  nomeInput.value = capo.nome;
  categoriaSelect.value = capo.categoria;
  coloreInput.value = capo.colore;
  stagioneSelect.value = capo.stagione;
  occasioneSelect.value = capo.occasione;
  fotoInput.required = false;
  formTitolo.textContent = "Modifica capo";
  btnSalvaCapo.textContent = "Salva modifiche";
  btnAnnullaModifica.hidden = false;
  nomeInput.focus();
}

function resetFormModifica() {
  capoIdInput.value = "";
  fotoInput.required = true;
  formTitolo.textContent = "Aggiungi un capo";
  btnSalvaCapo.textContent = "Aggiungi all'armadio";
  btnAnnullaModifica.hidden = true;
  form.reset();
}

btnAnnullaModifica.onclick = resetFormModifica;

// Motore abbinamenti con alternative
function valutaOutfit(pezzi, richiesta) {
  const colori = pezzi.map((p) => p.colore.trim().toLowerCase());
  const nonNeutri = colori.filter((c) => !NEUTRI.has(c));
  let punti = 0;
  const motivi = [];

  if (nonNeutri.length <= 1) {
    punti += 3;
    motivi.push("base neutra");
  }
  if (new Set(colori).size >= 2) {
    punti += 2;
    motivi.push("contrasto");
  }
  if (colori.length >= 2 && colori[0] !== colori[1]) {
    punti += 1;
    motivi.push("pezzi distinti");
  }

  const matchRichiesta =
    richiesta !== "qualsiasi" ? pezzi.filter((p) => p.occasione === richiesta).length : 0;
  if (richiesta !== "qualsiasi") {
    punti += matchRichiesta * 4;
    if (matchRichiesta === pezzi.length) motivi.push(`stile ${ETICHETTE_OCCASIONE[richiesta]}`);
  }

  if (richiesta === "sera") {
    if (pezzi.some((p) => p.categoria === "vestiti" || p.categoria === "camicie")) punti += 2;
    if (colori.some((c) => COLORI_SERA.has(c))) punti += 1;
  } else if (richiesta === "casual") {
    if (pezzi.some((p) => p.categoria === "maglie" || p.categoria === "giacche")) punti += 2;
  } else if (richiesta === "lavoro") {
    if (pezzi.some((p) => p.categoria === "camicie" || p.categoria === "pantaloni")) punti += 2;
  }

  const stagioniSpecifiche = new Set(pezzi.map((p) => p.stagione).filter((s) => s !== "tutte"));
  if (stagioniSpecifiche.size <= 1) {
    punti += 2;
    const sLabel =
      stagioniSpecifiche.size === 1
        ? ETICHETTE_STAGIONE[[...stagioniSpecifiche][0]]
        : "tutte le stagioni";
    motivi.push(sLabel.toLowerCase());
  }

  return { punti, matchRichiesta, motivo: motivi.join(", ") || "abbinamento deciso" };
}

function applicaCandidato(best, richiesta, shoesCount, fallbackNota) {
  outfit = {
    top: best.top,
    outer: best.outer,
    bottom: best.bottom,
    dress: best.dress,
    shoes: best.shoes,
    extra: best.extra
  };
  aggiornaAvatar();

  const labelRichiesta =
    richiesta === "qualsiasi" ? "Consiglio" : `Outfit ${ETICHETTE_OCCASIONE[richiesta] || richiesta}`;
  const notaRipiego =
    richiesta !== "qualsiasi" && best.matchRichiesta === 0
      ? " (nessun capo marcato per questa occasione: adattato)"
      : "";
  const scarpeNota = shoesCount ? "" : " (aggiungi anche delle scarpe)";

  consiglioEl.textContent = `${labelRichiesta} (${best.motivo}): ${best.pezzi
    .map((p) => p.nome)
    .join(" + ")}${scarpeNota}${notaRipiego}${fallbackNota}.`;
}

function calcolaCandidati(richiesta) {
  const baseCapi = capi.filter(passaFiltriExtra);
  const pool = baseCapi.length >= 2 ? baseCapi : capi;
  const fallbackNota =
    baseCapi.length < 2 && (filtroStagione !== "tutte" || filtroOccasione !== "tutte")
      ? " (filtro troppo stretto: usato tutto l'armadio)"
      : "";

  const tops = pool.filter((c) => CATEGORIE_SOPRA.has(c.categoria));
  const outers = pool.filter((c) => c.categoria === "giacche");
  const bottoms = pool.filter((c) => CATEGORIE_SOTTO.has(c.categoria));
  const dresses = pool.filter((c) => c.categoria === "vestiti");
  const shoes = pool.filter((c) => c.categoria === "scarpe");
  const extras = pool.filter((c) => c.categoria === "accessori");

  const candidati = [];
  const extraPick = extras.length ? extras[0] : null;

  for (const t of tops) {
    for (const b of bottoms) {
      const outerOptions = richiesta === "sera" || filtroStagione === "inverno" ? [null, ...outers] : [null];
      for (const o of outerOptions.slice(0, 3)) {
        for (const s of (shoes.length ? shoes : [null]).slice(0, 3)) {
          const pezzi = [t, o, b, s, extraPick].filter(Boolean);
          const evalRes = valutaOutfit(pezzi, richiesta);
          candidati.push({ top: t, outer: o, bottom: b, dress: null, shoes: s, extra: extraPick, pezzi, ...evalRes });
        }
      }
    }
  }

  for (const d of dresses) {
    for (const s of (shoes.length ? shoes : [null]).slice(0, 3)) {
      const pezzi = [d, s, extraPick].filter(Boolean);
      const evalRes = valutaOutfit(pezzi, richiesta);
      candidati.push({ top: null, outer: null, bottom: null, dress: d, shoes: s, extra: extraPick, pezzi, ...evalRes });
    }
  }

  candidati.sort((a, b) => b.punti - a.punti);
  return { candidati: candidati.slice(0, 8), shoesCount: shoes.length, fallbackNota };
}

function suggerisciPerRichiesta(richiesta, rotazione = false) {
  richiestaSelect.value = richiesta;
  const { candidati, shoesCount, fallbackNota } = calcolaCandidati(richiesta);

  if (!candidati.length) {
    consiglioEl.textContent =
      "Carica almeno un Vestito oppure una combinazione di Maglie/Camicie + Pantaloni/Gonne.";
    return;
  }

  ultimiCandidati = candidati;
  indiceIdea = rotazione ? (indiceIdea + 1) % ultimiCandidati.length : 0;
  applicaCandidato(ultimiCandidati[indiceIdea], richiesta, shoesCount, fallbackNota);
}

btnSuggerisci.onclick = () => suggerisciPerRichiesta(richiestaSelect.value, false);
btnAltraIdea.onclick = () => suggerisciPerRichiesta(richiestaSelect.value, true);

document.querySelectorAll(".btn-chip").forEach((btn) => {
  btn.onclick = () => suggerisciPerRichiesta(btn.dataset.richiesta, false);
});

btnSvuota.onclick = () => {
  outfit = { top: null, outer: null, bottom: null, dress: null, shoes: null, extra: null };
  aggiornaAvatar();
  consiglioEl.textContent = "Avatar svuotato.";
};

// Outfit preferiti
btnSalvaOutfit.onclick = async () => {
  const pezzi = [outfit.dress, outfit.top, outfit.outer, outfit.bottom, outfit.shoes, outfit.extra].filter(Boolean);
  if (!pezzi.length) {
    consiglioEl.textContent = "Prova almeno un capo sull'avatar prima di salvare un preferito.";
    return;
  }
  const nome = nomeOutfitInput.value.trim() || `Outfit ${outfitSalvati.length + 1}`;
  const record = {
    id: crypto.randomUUID(),
    nome,
    ids: {
      top: outfit.top?.id || null,
      outer: outfit.outer?.id || null,
      bottom: outfit.bottom?.id || null,
      dress: outfit.dress?.id || null,
      shoes: outfit.shoes?.id || null,
      extra: outfit.extra?.id || null
    }
  };
  await putStore(STORE_OUTFIT, record);
  outfitSalvati = await leggiStore(STORE_OUTFIT);
  nomeOutfitInput.value = "";
  disegnaOutfitSalvati();
};

function disegnaOutfitSalvati() {
  conteggioOutfitEl.textContent = outfitSalvati.length;
  listaOutfitEl.innerHTML = "";
  if (!outfitSalvati.length) {
    listaOutfitEl.innerHTML = '<div class="capo-meta">Nessun outfit salvato ancora.</div>';
    return;
  }
  const byId = new Map(capi.map((c) => [c.id, c]));
  outfitSalvati.forEach((o) => {
    const div = document.createElement("div");
    div.className = "outfit-card";
    const info = document.createElement("div");
    info.innerHTML = `<strong>${o.nome}</strong>`;

    const azioni = document.createElement("div");
    azioni.className = "outfit-azioni";

    const btnCarica = document.createElement("button");
    btnCarica.type = "button";
    btnCarica.className = "btn-piccolo";
    btnCarica.textContent = "Indossa";
    btnCarica.onclick = () => {
      outfit = {
        top: byId.get(o.ids.top) || null,
        outer: byId.get(o.ids.outer) || null,
        bottom: byId.get(o.ids.bottom) || null,
        dress: byId.get(o.ids.dress) || null,
        shoes: byId.get(o.ids.shoes) || null,
        extra: byId.get(o.ids.extra) || null
      };
      aggiornaAvatar();
    };

    const btnDel = document.createElement("button");
    btnDel.type = "button";
    btnDel.className = "btn-secondario btn-piccolo";
    btnDel.textContent = "Elimina";
    btnDel.onclick = async () => {
      await deleteStore(STORE_OUTFIT, o.id);
      outfitSalvati = await leggiStore(STORE_OUTFIT);
      disegnaOutfitSalvati();
    };

    azioni.append(btnCarica, btnDel);
    div.append(info, azioni);
    listaOutfitEl.appendChild(div);
  });
}

// Backup JSON
btnEsporta.onclick = () => {
  const payload = {
    versione: 1,
    esportatoIl: new Date().toISOString(),
    capi,
    outfitSalvati
  };
  const blob = new Blob([JSON.stringify(payload)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "guardaroba-backup.json";
  a.click();
  URL.revokeObjectURL(url);
};

inputImporta.onchange = async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (!Array.isArray(data.capi)) throw new Error("Formato non valido");
    await clearStore(STORE_CAPI);
    await clearStore(STORE_OUTFIT);
    for (const c of data.capi) await putStore(STORE_CAPI, normalizzaCapo(c));
    for (const o of data.outfitSalvati || []) await putStore(STORE_OUTFIT, o);
    capi = await leggiStore(STORE_CAPI);
    outfitSalvati = await leggiStore(STORE_OUTFIT);
    outfit = { top: null, outer: null, bottom: null, dress: null, shoes: null, extra: null };
    disegnaSchede();
    disegnaArmadio();
    disegnaOutfitSalvati();
    aggiornaAvatar();
    consiglioEl.textContent = `Backup importato (${capi.length} capi).`;
  } catch {
    consiglioEl.textContent = "File di backup non valido.";
  } finally {
    e.target.value = "";
  }
};

// Svuota armadio
btnSvuotaArmadio.onclick = async () => {
  if (!capi.length && !outfitSalvati.length) return;
  if (!confirm("Vuoi eliminare tutti i capi, le foto e gli outfit salvati?")) return;
  await clearStore(STORE_CAPI);
  await clearStore(STORE_OUTFIT);
  capi = [];
  outfitSalvati = [];
  outfit = { top: null, outer: null, bottom: null, dress: null, shoes: null, extra: null };
  disegnaSchede();
  disegnaArmadio();
  disegnaOutfitSalvati();
  aggiornaAvatar();
};

// Filtri e preferenze
filtroStagioneSelect.onchange = () => { filtroStagione = filtroStagioneSelect.value; disegnaSchede(); disegnaArmadio(); };
filtroOccasioneSelect.onchange = () => { filtroOccasione = filtroOccasioneSelect.value; disegnaSchede(); disegnaArmadio(); };
btnResetFiltri.onclick = () => {
  filtroStagione = "tutte";
  filtroOccasione = "tutte";
  repartoAttivo = "tutti";
  filtroStagioneSelect.value = "tutte";
  filtroOccasioneSelect.value = "tutte";
  disegnaSchede();
  disegnaArmadio();
};

btnTema.onclick = () => {
  const prefs = caricaPrefs();
  prefs.dark = !prefs.dark;
  salvaPrefs(prefs);
  applicaPrefs();
};

tonoSelect.onchange = () => {
  const prefs = caricaPrefs();
  prefs.tono = tonoSelect.value;
  salvaPrefs(prefs);
  applicaPrefs();
};

function disegnaSchede() {
  schedeEl.innerHTML = "";
  const capiFiltrati = capi.filter(passaFiltriExtra);
  const opzioni = [{ id: "tutti", label: "Tutti" }, ...REPARTI];
  opzioni.forEach((op) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "scheda-btn" + (repartoAttivo === op.id ? " attiva" : "");
    const count = op.id === "tutti" ? capiFiltrati.length : capiFiltrati.filter((c) => c.categoria === op.id).length;
    btn.textContent = `${op.label} (${count})`;
    btn.onclick = () => { repartoAttivo = op.id; disegnaSchede(); disegnaArmadio(); };
    schedeEl.appendChild(btn);
  });
}

function creaCardCapo(capo) {
  const card = document.createElement("div");
  card.className = "capo-card";
  card.innerHTML = `
    <img src="${capo.foto}" alt="${capo.nome}" class="capo-thumb" />
    <strong class="capo-nome">${capo.nome}</strong>
    <div class="capo-meta">${etichettaReparto(capo.categoria)} · ${capo.colore}</div>
    <div class="capo-tag">${ETICHETTE_STAGIONE[capo.stagione] || capo.stagione} · ${ETICHETTE_OCCASIONE[capo.occasione] || capo.occasione}</div>
  `;

  const azioni = document.createElement("div");
  azioni.className = "capo-azioni";

  const btnProva = document.createElement("button");
  btnProva.type = "button";
  btnProva.textContent = "Prova";
  btnProva.onclick = () => indossaCapo(capo);

  const btnMod = document.createElement("button");
  btnMod.type = "button";
  btnMod.className = "btn-secondario";
  btnMod.textContent = "Modifica";
  btnMod.onclick = () => iniziaModifica(capo);

  const btnDel = document.createElement("button");
  btnDel.type = "button";
  btnDel.className = "btn-secondario";
  btnDel.textContent = "Elimina";
  btnDel.onclick = async () => {
    await deleteStore(STORE_CAPI, capo.id);
    for (const k of Object.keys(outfit)) if (outfit[k]?.id === capo.id) outfit[k] = null;
    capi = await leggiStore(STORE_CAPI);
    disegnaSchede();
    disegnaArmadio();
    disegnaOutfitSalvati();
    aggiornaAvatar();
  };

  azioni.append(btnProva, btnMod, btnDel);
  card.appendChild(azioni);
  return card;
}

function disegnaArmadio() {
  armadioEl.innerHTML = "";
  const capiFiltrati = capi.filter(passaFiltriExtra);
  const repartiDaMostrare = repartoAttivo === "tutti" ? REPARTI : REPARTI.filter((r) => r.id === repartoAttivo);
  let haQualcosa = false;

  repartiDaMostrare.forEach((reparto) => {
    const lista = capiFiltrati.filter((c) => c.categoria === reparto.id);
    if (!lista.length && repartoAttivo === "tutti") return;
    haQualcosa = true;

    const sez = document.createElement("div");
    sez.innerHTML = `<div class="reparto-titolo"><span>${reparto.label}</span><span class="reparto-conteggio">${lista.length}</span></div>`;
    const griglia = document.createElement("div");
    griglia.className = "reparto-griglia";
    if (!lista.length) griglia.innerHTML = '<div class="capo-meta">Nessun capo con i filtri attivi.</div>';
    else lista.forEach((capo) => griglia.appendChild(creaCardCapo(capo)));
    sez.appendChild(griglia);
    armadioEl.appendChild(sez);
  });

  if (!haQualcosa) {
    armadioEl.innerHTML = `<p class="capo-meta">${capi.length ? "Nessun capo corrisponde ai filtri." : "Armadio vuoto: aggiungi il primo capo qui sopra."}</p>`;
  }
}

form.onsubmit = async (evento) => {
  evento.preventDefault();
  const idMod = capoIdInput.value;
  const esistente = idMod ? capi.find((c) => c.id === idMod) : null;
  const file = fotoInput.files[0];
  if (!file && !esistente) return;

  const fotoCompressa = file ? await comprimiFoto(file) : esistente.foto;
  const record = {
    id: idMod || crypto.randomUUID(),
    nome: nomeInput.value.trim(),
    categoria: categoriaSelect.value,
    colore: coloreInput.value.trim(),
    stagione: stagioneSelect.value,
    occasione: occasioneSelect.value,
    foto: fotoCompressa
  };

  await putStore(STORE_CAPI, record);
  capi = await leggiStore(STORE_CAPI);
  resetFormModifica();
  disegnaSchede();
  disegnaArmadio();
  disegnaOutfitSalvati();
};

(async function init() {
  applicaPrefs();
  db = await apriDB();
  capi = (await leggiStore(STORE_CAPI)).map(normalizzaCapo);
  outfitSalvati = await leggiStore(STORE_OUTFIT);
  disegnaSchede();
  disegnaArmadio();
  disegnaOutfitSalvati();
  aggiornaAvatar();
})();