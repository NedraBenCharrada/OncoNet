const API = (window.ONCONET_API || "").replace(/\/$/, "");
const MAX = 8 * 1024 * 1024;
const $ = id => document.getElementById(id);
const drop = $("drop"), file = $("file"), preview = $("preview"), dropText = $("dropText"),
      result = $("result"), go = $("go");
let current = null;

const setResult = (cls, html) => { result.className = "result " + cls; result.innerHTML = html; };

function choose(f) {
  if (!f) return;
  if (!/^image\/(png|jpeg)$/.test(f.type)) return setResult("err", "<h3>Format non pris en charge</h3><p>Utilisez une image JPG ou PNG.</p>");
  if (f.size > MAX) return setResult("err", "<h3>Image trop lourde</h3><p>La taille maximale est de 8 Mo.</p>");
  current = f;
  preview.src = URL.createObjectURL(f);
  preview.hidden = false; dropText.hidden = true; drop.classList.add("has");
  setResult("", "<p>Image chargée. Appuyez sur <strong>Voir le résultat</strong>.</p>");
}
file.addEventListener("change", () => choose(file.files[0]));
["dragenter", "dragover"].forEach(e => drop.addEventListener(e, ev => { ev.preventDefault(); drop.classList.add("over"); }));
["dragleave", "drop"].forEach(e => drop.addEventListener(e, ev => { ev.preventDefault(); drop.classList.remove("over"); }));
drop.addEventListener("drop", ev => choose(ev.dataTransfer.files[0]));
drop.addEventListener("keydown", ev => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); file.click(); } });

const MSG = {
  400: "Ce fichier n'est pas une image valide (JPG ou PNG).",
  413: "L'image est trop lourde (8 Mo maximum).",
  422: "Aucune lésion n'a pu être repérée sur cette image. Essayez un recadrage plus net autour de la masse."
};

go.addEventListener("click", async () => {
  if (!current) return setResult("err", "<h3>Aucune image</h3><p>Chargez d'abord l'image recadrée de la lésion.</p>");
  go.disabled = true;
  setResult("", "<p>Analyse en cours… (quelques secondes)</p>");
  try {
    const fd = new FormData(); fd.append("file", current);
    const r = await fetch(API + "/predict", { method: "POST", body: fd });
    if (!r.ok) {
      let detail = ""; try { detail = (await r.json()).detail; } catch (_) {}
      return setResult("err", `<h3>Analyse impossible</h3><p>${MSG[r.status] || "Le service a renvoyé une erreur. Réessayez."}</p>`);
    }
    show(await r.json());
  } catch (e) {
    setResult("err", "<h3>Service indisponible</h3><p>Impossible de joindre le serveur d'analyse. Vérifiez qu'il est démarré, puis réessayez.</p>");
  } finally { go.disabled = false; }
});

function show(d) {
  const p = Math.round(d.probability_malignant * 100), t = Math.round(d.threshold * 100);
  const bad = d.label === "malignant";
  setResult(bad ? "bad" : "ok", `
    <h3>${bad ? "Plutôt maligne" : "Plutôt bénigne"}</h3>
    <p class="proba">Probabilité de malignité : <strong>${p} %</strong></p>
    <div class="meter" role="img" aria-label="Probabilité ${p} pour cent, seuil ${t} pour cent">
      <i style="width:${p}%"></i><b style="left:${t}%" title="Seuil de décision"></b>
    </div>
    <p class="small">Le trait indique le seuil de décision (${t} %).</p>
    <div class="pair">
      <figure><img src="${preview.src}" alt="Image chargée"><figcaption>Image</figcaption></figure>
      <figure><img src="${d.overlay}" alt="Contour de la lésion en rouge"><figcaption>Contour repéré</figcaption></figure>
    </div>
    <p class="small">Vérifiez que le contour rouge correspond bien à la lésion : sinon, ne tenez pas compte du résultat.
    Prototype de recherche, à confronter à l'examen clinique, à l'imagerie et à l'anatomopathologie.</p>`);
}
