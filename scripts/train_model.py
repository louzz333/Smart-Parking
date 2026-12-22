#!/usr/bin/env python3
"""
Smart Parking — ML training pipeline (cahier des charges, I.3 + Projet 05).

- Synthetic dataset (clearly identified), chronological 70/15/15 split
  (train / validation / test), no shuffle, no row leakage.
- Features are computed from the PAST only: current free, 3/5-window averages,
  trend (3h mean lag), hour, day-of-week, recent entries/exits.
- Baseline : persistence (predict current free_spots)
- Model : Random Forest (scikit-learn)
- Evaluation on the untouched test set : MAE + RMSE, vs the baseline.
- Saves the model (joblib) + a JSON info block and JSON metrics.
"""
import hashlib, json
from datetime import datetime

import numpy as np
import pandas as pd
import joblib
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error, mean_squared_error
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

DATA = "dataset/smart_parking_dataset.csv"
MODEL_OUT = "models/smart_parking_rf.joblib"
INFO_OUT = "models/model_info.json"
SEED = 42

# ---------------------------------------------------------------- load data
df = pd.read_csv(DATA, parse_dates=["timestamp"])
print("dataset rows:", len(df))

# rolling features (past-only)
df["free_avg3"] = df["free_spots"].shift(1).rolling(3, min_periods=1).mean()
df["free_avg5"] = df["free_spots"].shift(1).rolling(5, min_periods=1).mean()
df["free_trend"] = df["free_spots"].shift(1).rolling(3, min_periods=1).mean() - df["free_spots"].shift(1).rolling(3, min_periods=1).mean().shift(1)
df["hour_sin"] = np.sin(2 * np.pi * df["hour"] / 24)
df["hour_cos"] = np.cos(2 * np.pi * df["hour"] / 24)
df["entries_recent"] = df["entries"].shift(1).rolling(2, min_periods=1).sum()
df["exits_recent"] = df["exits"].shift(1).rolling(2, min_periods=1).sum()
df = df.dropna(subset=["free_avg3", "free_avg5", "free_trend", "entries_recent", "exits_recent"]).reset_index(drop=True)

FEATURES = ["free_spots", "free_avg3", "free_avg5", "free_trend",
            "hour_sin", "hour_cos", "dayofweek", "weekday",
            "entries_recent", "exits_recent"]
TARGET = "free_spots_future"

X = df[FEATURES].values
y = df[TARGET].values
print("features:", FEATURES)
print("target mean: %.2f  shape: %s" % (y.mean(), X.shape))

# ------------------------------------------------------ chronological split
n = len(df)
i_train = int(n * 0.70)
i_val = int(n * 0.85)
splits = {"train": (0, i_train), "val": (i_train, i_val), "test": (i_val, n)}
print("split sizes:", {k: (b - a) for k, (a, b) in splits.items()})

X_train, y_train = X[0:i_train], y[0:i_train]
X_val, y_val = X[i_train:i_val], y[i_train:i_val]
X_test, y_test = X[i_val:], y[i_val:]

# --------------------------------------------------------- baseline (persistence)
persistence_pred_test = df.loc[i_val:, "free_spots"].values
baseline_mae = mean_absolute_error(y_test, persistence_pred_test)
baseline_rmse = np.sqrt(mean_squared_error(y_test, persistence_pred_test))
print("baseline persistence test  MAE=%.2f  RMSE=%.2f" % (baseline_mae, baseline_rmse))

# ------------------------------------------------------------- model training
model = Pipeline([
    ("scaler", StandardScaler()),
    ("rf", RandomForestRegressor(
        n_estimators=300, max_depth=8, min_samples_leaf=2,
        random_state=SEED, n_jobs=-1)),
])
model.fit(X_train, y_train)

# validation (to pick/check sanity) and test (never used to fit)
val_pred = model.predict(X_val)
val_mae = mean_absolute_error(y_val, val_pred)
val_rmse = np.sqrt(mean_squared_error(y_val, val_pred))
test_pred = model.predict(X_test)
test_mae = mean_absolute_error(y_test, test_pred)
test_rmse = np.sqrt(mean_squared_error(y_test, test_pred))
print("RF val   MAE=%.2f  RMSE=%.2f" % (val_mae, val_rmse))
print("RF test  MAE=%.2f  RMSE=%.2f" % (test_mae, test_rmse))

# ------------------------------------------------------------------ save
joblib.dump(model, MODEL_OUT)

info = {
    "model": "SmartParkingRandomForest",
    "version": "1.0.0",
    "task": "regression",
    "target": TARGET,
    "horizon_minutes": 30,
    "algorithm": "RandomForestRegressor(300 trees, max_depth=8, min_samples_leaf=2, standard scaler)",
    "features": FEATURES,
    "target_description": "Nombre de places libres après 30 minutes (cible du cahier Projet 05)",
    "split": "chronological 70/15/15 (train/val/test) — no shuffle, no leakage",
    "synthetic_data": True,
    "dataset": {"file": DATA, "rows": len(df), "source": "synthetic generative model (see scripts/generate_dataset.py)"},
    "dataset_sha256": hashlib.sha256(open(DATA, "rb").read()).hexdigest(),
    "metrics_test": {
        "mae": float(test_mae), "rmse": float(test_rmse),
        "persistence_mae": float(baseline_mae), "persistence_rmse": float(baseline_rmse),
    },
    "metrics_val": {"mae": float(val_mae), "rmse": float(val_rmse)},
    "trained_at": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
    "seed": SEED,
    "notes": "Modèle entraîné sur données synthétiques clairement identifiées (pas de vrai capteur). Évalué sur le test chronologique jamais utilisé pour l'apprentissage. Le modèle sert au dashboard par inférence (voir js/ml.js + docs/ml.md).",
}
with open(INFO_OUT, "w") as f:
    json.dump(info, f, indent=2, ensure_ascii=False)

print("saved model:", MODEL_OUT)
print("metrics test: mae=%.2f rmse=%.2f" % (test_mae, test_rmse))
print("metrics val : mae=%.2f rmse=%.2f" % (val_mae, val_rmse))
print("baseline(test): mae=%.2f rmse=%.2f" % (baseline_mae, baseline_rmse))
