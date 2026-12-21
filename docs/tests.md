# Preuves des tests — Projet 05 (Smart Parking)

Synthèse des tests (voir aussi ci-dessous la politique de déploiement). Les résultats réels
retenus ici proviennent de l'environnement de développement (Python 3.11, scikit-learn 1.9.1).

## 1. Tests spécifiques au cahier Projet 05 (3 tests)

| # | Test | Déclenchement | Résultat attendu | Statut |
|---|---|---|---|---|
| 1 | **Parking plein** | Bouton « Parking plein » | Les 32 places deviennent occupées (car-cards) ; LCD `TEST: parking plein`, `Libres: 0/32` | ✅ Simulé dans le dashboard interactif |
| 2 | **Place libérée** | Bouton « Place libérée » (ou « Faire partir » sur une place sélectionnée) | Un véhicule part, LCD/panneau montrent la durée, `Libres: 1/32` | ✅ Simulé + durée affichée |
| 3 | **Badge inconnu** | Bouton « Badge inconnu » | LCD « Accès refusé » + buzzer + LED rouge + toast `✗ Badge inconnu` | ✅ Simulé |

## 2. Tests communs (I.1 / I.4)

| # | Test | Politique | Statut |
|---|---|---|---|
| 4 | 6 capteurs | Affichés dans le dashboard (HC-SR04, IR, PIR, LDR, DHT22, Contact) avec LED + valeur | ✅ Simulé |
| 5 | Commandes | Entrée/sortie véhicule + auto-mode + barrière (servo) via topic `commands` | ✅ Simulé |
| 6 | Refus RFID | Badge inconnu → refus + log | ✅ Simulé |
| 7 | MQTT (hTTP/TSL) | Liaison HiveMQ WebSocket 8884 TLS + ACLs | ⚠️ **documenté + code, à vérifier avec un vrai compte** |
| 8 | HTTPS | Dashboard via proxy TLS (Nginx/CloudFront) | ⚠️ **documenté (déploiement)** |
| 9 | Persistance | Dataset + joblib + JSON — cf. `dataset/` et `models/` | ✅ Fichiers à jour |
| 10 | Déconnexion / reconnexion | Dashboard sur HTTP LOCAL (aucune connexion Cloud) → dégrade proprement | ✅ (pill « Cloud : non configuré ») |
| 11 | Latence | Timeout/intervalle d'envoi réel (< 200 ms pour le local, non mesurable sans vrai cluster) | ⚠️ **à mesurer en prod** |
| 12 | ML | MAE / RMSE sur le test chronologique 15 % (cf. `notebooks/SmartParking_ML.ipynb` et `models/model_info.json`) | ✅ Mesuré |

## 3. Résultats ML réels (notebook exécuté — voir notebook pour le détail)

| Métrique | Val. | Test | Persistance (test) |
|---|---|---|---|
| MAE | 1.57 | **1.62** | 1.89 |
| RMSE | 1.91 | **2.04** | 2.40 |
| Gain RF vs persistance (test) | — | **MAE -14.4 %** | — |

- Split chronologique 70/15/15 — pas de shuffle, pas de fuite temporelle (règle I.3).
- Split train = 2 013 exemples · val = 432 · test = 432.
- Données **synthétiques** clairement identifiées (voir `dataset/dictionnaire.md`).

## 4. Reproduction (commande)

```bash
# Dataset
python3 scripts/generate_dataset.py
# Modèle + métriques
python3 scripts/train_model.py
# Notebook
python3 -m jupyter nbconvert --to notebook --execute --inplace notebooks/SmartParking_ML.ipynb
```

## 5. Limites et risques

- **Wokwi non exécuté ici** : `wokwi/diagram.json` et `wokwi/sketch.ino` sont visés, mais la
  simulation n'a pas été lancée dans cet environnement (pas de toolchain). Le firmware ESP32
  doit être vérifié dans Wokwi avant dépôt.
- **Cloud non déployé** : les identifiants HiveMQ ne sont pas disponibles ; le dashboard
  reste fonctionnel en mode local et `js/mqtt.js` gère proprement la déconnexion.
- **Données et modèle** : ML entraîné sur un dataset synthétique (même forme, pas une
  validation physique). Ne pas interpréter les métriques comme garantie réelle.
- **HTTPS** : le dashboard est servi en HTTP local (`python3 -m http.server`). En production
  il faut un reverse proxy TLS (Nginx, Caddy, CloudFront).
