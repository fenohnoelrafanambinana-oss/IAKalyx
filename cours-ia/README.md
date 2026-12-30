---
title: Pose une question a ton cours
sdk: docker
app_port: 7860
---

## Lancer en local (gratuit, Python 3.11)

    pip install -r requirements.txt
    uvicorn main:app --port 7860

Ouvrir http://localhost:7860 (le premier lancement télécharge les modèles).

## Déployer sur Hugging Face Spaces (abonnement PRO requis pour Docker)

1. Créer un Space, SDK Docker.
2. Onglet Files : envoyer tous ces fichiers en gardant le dossier static.
3. Attendre la fin du build.
