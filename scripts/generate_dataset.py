#!/usr/bin/env python3
"""
Smart Parking — synthetic dataset generator.

Faithful to the cahier des charges (Projet 05): the dataset is clearly
SYNTHETIC (generated locally, no real sensors), timestamped at 15-minute
resolution for 30 days. Columns include occupancy, entries/exits, the time
features needed by the model (hour, day-of-week) and the 6 sensors, plus
the 30-minute-ahead target `free_spots_future` (cible).
"""
import numpy as np
import pandas as pd
from datetime import datetime

SEED = 42
TOTAL_SPOTS = 32
STEP_MINUTES = 15
N_DAYS = 30
START = pd.Timestamp("2026-11-23 00:00:00")
HORIZON_MINUTES = 30

rng = np.random.default_rng(SEED)

# ---- latent demand model ---------------------------------------------------
# Morning + evening peaks, light nights. Weekday > weekend.
def demand_profile(hour, dow):
    peak_morning = np.exp(-((hour - 9.0) ** 2) / (2 * 1.6 ** 2))
    peak_evening = np.exp(-((hour - 18.5) ** 2) / (2 * 2.2 ** 2))
    weekday = 1.0 - 0.35 * (dow >= 5)   # lighter at weekends
    return (4.0 + 16.5 * (peak_morning + peak_evening)) * weekday

n_steps = (N_DAYS * 24 * 60) // STEP_MINUTES
ts_index = [START + pd.Timedelta(minutes=i * STEP_MINUTES) for i in range(n_steps + 1)]

rows = []
latent = 16.0
for t in ts_index:
    hour = t.hour + t.minute / 60.0
    dow = t.day_of_week
    profile = demand_profile(hour, dow)
    latent = latent + 0.35 * (profile - latent) + rng.normal(0, 1.6)
    latent = float(np.clip(latent, 1.0, TOTAL_SPOTS - 0.5))
    occupied = int(round(latent))
    occupied = int(np.clip(occupied, 0, TOTAL_SPOTS))
    free = TOTAL_SPOTS - occupied

    # entries/exits (per 15-minute bucket, noisy)
    entries = max(0, int(round(rng.normal(2.4 + 1.6 * demand_profile(hour, dow) / 10.0, 1.1))))
    exits = max(0, int(round(rng.normal(2.0 + 1.4 * demand_profile(hour, dow) / 10.0, 1.0))))
    # make occupancy consistent-ish by balancing (illustrative only)
    # (not a strict physical simulation — the point is a realistic shape)

    # climate/light — clear day/night cycle, damped warm peaks at midday
    diurnal = np.sin((hour - 15.0) / 24.0 * 2 * np.pi)
    temp = 23 + 6.5 * diurnal + rng.normal(0, 0.8)
    humidity = np.clip(58 - 11 * diurnal + rng.normal(0, 2.5), 20, 95)
    lux = (900 + 1200 * np.sin((hour - 6.0) / 12.0 * np.pi)) if 6 < hour < 18 else rng.normal(35, 12)
    lux = float(np.clip(lux, 0, 1400))

    barrier_open = int(rng.random() < 0.08)

    # RFID events — only on some rows, at passage moments
    rfid_role = None
    if entries > 3 and rng.random() < 0.35:
        rfid_role = rng.choice(["subscriber", "manager", "unknown"], p=[0.55, 0.35, 0.10])

    rows.append(dict(
        timestamp=t,
        hour_float=hour,
        hour=t.hour,
        dayofweek=int(dow),
        weekday=int(dow < 5),
        month=int(t.month),
        free_spots=free,
        occupied_spots=occupied,
        reserved_spots=int(np.clip(int(round(rng.normal(1.5, 0.8))), 0, 4)),
        entries=entries,
        exits=exits,
        temp_c=float(np.round(temp, 2)),
        humidity_pct=float(np.round(humidity, 1)),
        lux=float(np.round(lux, 1)),
        barrier_open=barrier_open,
        rfid_role=rfid_role or "none",
    ))

df = pd.DataFrame(rows)

# --- target: free spots 30 minutes ahead ------------------------------------
horizon_steps = HORIZON_MINUTES // STEP_MINUTES
df["free_spots_future"] = df["free_spots"].shift(-horizon_steps)

# drop the final horizon horizon (no future)
df = df.dropna(subset=["free_spots_future"]).reset_index(drop=True)

# --- write CSV ----------------------------------------------------------------
out = "dataset/smart_parking_dataset.csv"
df.to_csv(out, index=False)
print("written:", out, "rows:", len(df))
print(df.head(3).to_string())
print("\nfree_spots distribution: mean=%.1f min=%d max=%d" % (df.free_spots.mean(), df.free_spots.min(), df.free_spots.max()))
