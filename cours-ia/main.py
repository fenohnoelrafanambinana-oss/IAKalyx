import uuid
import chromadb
import pymupdf
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from sentence_transformers import SentenceTransformer
from transformers import AutoModelForCausalLM, AutoTokenizer

EMBED = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"
LLM = "Qwen/Qwen2.5-0.5B-Instruct"

embedder = SentenceTransformer(EMBED)
tokenizer = AutoTokenizer.from_pretrained(LLM)
model = AutoModelForCausalLM.from_pretrained(LLM)
db = chromadb.Client()  # en mémoire : effacé au redémarrage
app = FastAPI()


class Question(BaseModel):
    document_id: str
    question: str


def decouper(texte, taille=90, recouvrement=20):
    mots = texte.split()
    for i in range(0, len(mots), taille - recouvrement):
        yield " ".join(mots[i:i + taille])


@app.post("/upload")
def upload(file: UploadFile = File(...)):
    data = file.file.read()
    if len(data) > 10_000_000:
        raise HTTPException(400, "PDF trop gros (10 Mo maximum).")
    try:
        pdf = pymupdf.open(stream=data, filetype="pdf")
        passages = [(p, n) for n, page in enumerate(pdf, 1)
                    for p in decouper(page.get_text())]
    except Exception:
        raise HTTPException(400, "Impossible de lire ce PDF.")
    if not passages:
        raise HTTPException(400, "Aucun texte trouvé (PDF scanné ?).")

    doc_id = uuid.uuid4().hex
    textes = [p for p, _ in passages]
    col = db.create_collection("doc_" + doc_id, metadata={"hnsw:space": "cosine"})
    col.add(
        ids=[str(i) for i in range(len(textes))],
        documents=textes,
        embeddings=embedder.encode(textes).tolist(),
        metadatas=[{"page": n} for _, n in passages],
    )
    return {"document_id": doc_id}


@app.post("/ask")
def ask(q: Question):
    try:
        col = db.get_collection("doc_" + q.document_id)
    except Exception:
        raise HTTPException(404, "Document introuvable, importez-le à nouveau.")
    r = col.query(query_embeddings=embedder.encode([q.question]).tolist(),
                  n_results=min(3, col.count()))
    pages = [m["page"] for m in r["metadatas"][0]]
    contexte = "\n\n".join(f"[page {p}] {t}" for p, t in zip(pages, r["documents"][0]))
    messages = [
        {"role": "system", "content": "Réponds en français, brièvement, uniquement à partir des extraits. "
         "Si la réponse n'y est pas, dis : Je n'ai pas trouvé cette information."},
        {"role": "user", "content": f"Extraits :\n{contexte}\n\nQuestion : {q.question}"},
    ]
    texte = tokenizer.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)
    entree = tokenizer(texte, return_tensors="pt")
    sortie = model.generate(**entree, max_new_tokens=150, do_sample=False)
    reponse = tokenizer.decode(sortie[0][entree["input_ids"].shape[1]:], skip_special_tokens=True)
    return {"answer": reponse.strip(), "pages": sorted(set(pages))}


app.mount("/", StaticFiles(directory="static", html=True), name="static")
