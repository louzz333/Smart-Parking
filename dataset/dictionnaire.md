# Smart Parking — Dictionnaire des variables (dataset synthétique)

⚠️ **Données synthétiques** — générées localement par `scripts/generate_dataset.py`
(seed 42). Aucune donnée réelle de capteur. Cette déclaration est obligatoire au cahier des
charges ("données synthétiques clairement identifiées"). Fichier : `smart_parking_dataset.csv`.

Résolution : 15 min · 30 jours · 2 879 lignes · horizon ML : 30 min.

## Identification
| Colonne | Type | Description |
|---|---|---|
| `timestamp` | timestamp (UTF-8, UTC local) | Horodatage de l'observation |
| `hour_float` / `hour` | float / int | Heure locale décimale et tronquée |
| `dayofweek` | int 0–6 | Jour de la semaine (0 = lundi) |
| `weekday` | bool | 1 si semaine (lundi–vendredi), 0 sinon |
| `month` | int | Mois courant |

## Occupation (scénario)
| Colonne | Type | Description |
|---|---|---|
| `free_spots` | int 0–32 | Places libres au moment t — **cible des features** |
| `occupied_spots` | int 0–32 | Places occupées |
| `reserved_spots` | int 0–4 | Places réservées (manuellement ou RFID) |
| `free_spots_future` | int 0–32 | **Cible de prédiction** : places libres **30 min plus tard** |

## Entrées / sorties (scénario)
| Colonne | Type | Description |
|---|---|---|
| `entries` | int ≥ 0 | Entrées de véhicules par 15 min |
| `exits` | int ≥ 0 | Sorties de véhicules par 15 min |
| `rfid_role` | str | Badge observé au dernier passage : `subscriber` / `manager` / `unknown` / `none` |

## Capteurs (6 capteurs du cahier Projet 05)
| Colonne | Type | Capteur | Unité |
|---|---|---|---|
| `temp_c` | float | DHT22 | °C |
| `humidity_pct` | float | DHT22 | % |
| `lux` | float | LDR | lux |
| `barrier_open` | int 0/1 | Contact (barrière) | 0 = fermée, 1 = ouverte |
| — | — | HC-SR04 (occupation) | distance simulée par `free_spots` (≈ taux d'occupation) — **voir note** |
| — | — | IR (passage) | `entries` + `exits` (compteurs de passage) |
| — | — | PIR (présence) | rapprochable de l'activité d'entrée/sortie |

## Notes de modélisation
- Le modèle apprend `free_spots_future` à partir de `features` (voir `notebooks/SmartParking_ML.ipynb`).
- Les variables de type "moyenne/trend" sont **à 30+ min en arrière** (computed from the past only).
- Les valeurs HC-SR04/IR/PIR sont agrégées dans `free_spots`/`entries`/`exits` pour rester fidèles au cahier
  sans inventer de mesures physiques impossible à simuler. Une vraie collecte requiert ESP32 + capteurs réels.

## Fichier voisin
- `dataset/smart_parking_dataset.csv` — fichier brut (2 879 lignes)
