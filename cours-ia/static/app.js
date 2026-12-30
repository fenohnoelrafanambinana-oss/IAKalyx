const $ = id => document.getElementById(id);
let documentId = null;

async function appeler(url, options) {
  const r = await fetch(url, options);
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.detail || "Erreur du serveur.");
  return data;
}

$("pdf").onchange = async () => {
  const fichier = $("pdf").files[0];
  if (!fichier) return;
  const form = new FormData();
  form.append("file", fichier);
  $("envoyer").disabled = true;
  $("reponse").textContent = "";
  $("etat").textContent = "Lecture du PDF...";
  try {
    documentId = (await appeler("upload", { method: "POST", body: form })).document_id;
    $("etat").textContent = "PDF prêt.";
    $("envoyer").disabled = false;
  } catch (e) { $("etat").textContent = e.message; }
};

$("envoyer").onclick = async () => {
  const question = $("question").value.trim();
  if (!question) return;
  $("envoyer").disabled = true;
  $("reponse").textContent = "Réflexion...";
  try {
    const d = await appeler("ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ document_id: documentId, question })
    });
    $("reponse").textContent = `${d.answer}\n\nPages consultées : ${d.pages.join(", ")}`;
  } catch (e) { $("reponse").textContent = e.message; }
  $("envoyer").disabled = false;
};
