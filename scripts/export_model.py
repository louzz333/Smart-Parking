"""Export the trained Random Forest to JSON so the browser can run it."""
import json, joblib
m = joblib.load("models/smart_parking_rf.joblib")
sc, rf = m["scaler"], m["rf"]
trees = []
for e in rf.estimators_:
    t = e.tree_
    trees.append([[int(f), float(th * sc.scale_[f] + sc.mean_[f]), int(l), int(r)] if l >= 0
                  else [-1, float(v[0][0])]
                  for f, th, l, r, v in zip(t.feature, t.threshold, t.children_left, t.children_right, t.value)])
json.dump(trees, open("models/rf.json", "w"), separators=(",", ":"))
