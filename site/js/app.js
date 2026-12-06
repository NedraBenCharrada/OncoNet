const API = (window.ONCONET_API || "").replace(/\/$/, "");
const MAX = 8 * 1024 * 1024;
const SHOW_CONTOUR = false; // true = also show the image with the lesion outline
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
  if (preview.src.startsWith("blob:")) URL.revokeObjectURL(preview.src);
  preview.src = URL.createObjectURL(f);
  preview.hidden = false;
  dropText.style.display = "none";
  drop.classList.add("has");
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
    const fd = new FormData();
    fd.append("file", current);
    const r = await fetch(API + "/predict", { method: "POST", body: fd });
    if (!r.ok) {
      return setResult("err", `<h3>Analyse impossible</h3><p>${MSG[r.status] || "Le service a renvoyé une erreur. Réessayez."}</p>`);
    }
    show(await r.json());
  } catch (e) {
    setResult("err", "<h3>Service indisponible</h3><p>Impossible de joindre le serveur d'analyse. Vérifiez qu'il est démarré, puis réessayez.</p>");
  } finally {
    go.disabled = false;
  }
});

function show(d) {
  // For you only (F12 > Console). Delete this line when your tests are finished.
  console.log("proba:", d.probability_malignant, "seuil:", d.threshold);

  const bad = d.label === "malignant";
  const contour = SHOW_CONTOUR ? `
    <div class="pair">
      <figure><img src="${preview.src}" alt="Image chargée"><figcaption>Image</figcaption></figure>
      <figure><img src="${d.overlay}" alt="Contour de la lésion en rouge"><figcaption>Contour repéré</figcaption></figure>
    </div>
    <p class="small">Vérifiez que le contour rouge correspond bien à la lésion : sinon, ne tenez pas compte du résultat.</p>` : "";
  setResult(bad ? "bad" : "ok", `
    <h3>${bad ? "Plutôt maligne" : "Plutôt bénigne"}</h3>
    <p>${bad
      ? "Une confirmation anatomopathologique est recommandée, à confronter à l'examen clinique et à l'imagerie."
      : "Ce résultat reste une aide à l'orientation : poursuivez la surveillance selon votre jugement clinique."}</p>
    ${contour}
    <p class="small">Prototype de recherche : ne constitue pas un diagnostic.</p>`);
}