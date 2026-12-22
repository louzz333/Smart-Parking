// ============================================================================
//  ML module (Projet 05 cahier des charges):
//  Prévoir les places libres dans 30 minutes.
//  - Baseline: persistance (on prédit l'état courant)
//  - Random Forest (arbres de décision bootstrapés)
//  - Métriques: MAE / RMSE
// ============================================================================

import { CONFIG, TOTAL_SPOTS } from './config.js';
import { state, bus } from './state.js';
import { rand, clamp } from './utils.js';

// ---- Synthetic history ----------------------------------------------------
// Smooth day-cycle pattern with noise — 30 snapshots of free spots.
function buildHistory() {
  const history = [];
  for (let i = 0; i < 30; i++) {
    // day-cycle: trough at night, peak midday
    const pattern = Math.sin((i / 30) * Math.PI * 2 - Math.PI / 2) * 11;
    const value = clamp(Math.round(17 + pattern + rand(-2.5, 2.5)), 0, TOTAL_SPOTS);
    history.push(value);
  }
  return history;
}

// ---- Random Forest ---------------------------------------------------------
function featuresOf(history, i) {
  const last = history[i];
  const avg3 = (last + (history[i - 1] ?? last) + (history[i - 2] ?? last)) / 3;
  const avg5 = history.slice(Math.max(0, i - 4), i + 1).reduce((a, b) => a + b, 0) / Math.min(i + 1, 5);
  const trend = last - history[0];
  return [last, avg3, avg5, trend];
}

function buildTree(dataset, depth, minSamples = 4, maxDepth = 6) {
  // dataset: rows of [features..., target]
  const ys = dataset.map((r) => r[r.length - 1]);
  const mean = ys.reduce((a, b) => a + b, 0) / ys.length;
  const variance = ys.reduce((a, y) => a + (y - mean) ** 2, 0) / ys.length;
  if (depth >= maxDepth || dataset.length < minSamples || variance < 0.5) {
    return { type: 'leaf', value: mean };
  }
  const nFeatures = dataset[0].length - 1;
  let best = null, bestGain = -Infinity, bestFeature = -1;
  for (let f = 0; f < nFeatures; f++) {
    let thresholds = dataset.map((r) => r[f]);
    thresholds = [...new Set(thresholds.map((v) => Math.round(v * 10) / 10))];
    for (const t of thresholds) {
      const left = dataset.filter((r) => r[f] <= t);
      const right = dataset.filter((r) => r[f] > t);
      if (!left.length || !right.length) continue;
      const ml = left.reduce((a, r) => a + r[r.length - 1], 0) / left.length;
      const mr = right.reduce((a, r) => a + r[r.length - 1], 0) / right.length;
      const gain = (left.length / dataset.length) * (mean - ml) ** 2 + (right.length / dataset.length) * (mean - mr) ** 2;
      if (gain > bestGain) { bestGain = gain; best = { feature: f, threshold: t }; bestFeature = f; }
    }
  }
  if (!best) return { type: 'leaf', value: mean };
  const left = dataset.filter((r) => r[bestFeature] <= best.threshold);
  const right = dataset.filter((r) => r[bestFeature] > best.threshold);
  return {
    type: 'node', feature: bestFeature, threshold: best.threshold,
    left: buildTree(left, depth + 1, minSamples, maxDepth),
    right: buildTree(right, depth + 1, minSamples, maxDepth),
  };
}

function predictTree(node, row) {
  if (node.type === 'leaf') return node.value;
  return row[node.feature] <= node.threshold ? predictTree(node.left, row) : predictTree(node.right, row);
}

function trainRandomForest(history, nTrees = 24) {
  // Build rows: last 5 values as training inputs, next value as target
  const rows = [];
  for (let i = 3; i < history.length - 1; i++) {
    rows.push([...featuresOf(history, i), history[i + 1]]);
  }
  const trees = [];
  for (let t = 0; t < nTrees; t++) {
    const sample = [];
    for (let i = 0; i < rows.length; i++) sample.push(rows[Math.floor(Math.random() * rows.length)]);
    trees.push(buildTree(sample, 0));
  }
  // Apply on the latest state
  const current = history[history.length - 1];
  const inputRow = featuresOf(history, history.length - 1);
  const preds = trees.map((tr) => predictTree(tr, inputRow));
  const rfPred = preds.reduce((a, b) => a + b, 0) / preds.length;
  return { rfPred, persistencePred: current, forest: trees };
}

// ---- Metrics ---------------------------------------------------------------
// MAE / RMSE on held-out "next snapshot" targets.
function metrics(history, forest) {
  const actuals = [], pers = [], rf = [];
  for (let i = 3; i < history.length - 1; i++) {
    const row = [...featuresOf(history, i), history[i + 1]];
    actuals.push(history[i + 1]);
    pers.push(row[0]);                       // persistence: predict current
    rf.push(predictForest(forest, row));     // RF: mean of trees
  }
  const maeOf = (ps) => actuals.reduce((a, y, i) => a + Math.abs(y - ps[i]), 0) / actuals.length;
  const rmseOf = (ps) => Math.sqrt(actuals.reduce((a, y, i) => a + (y - ps[i]) ** 2, 0) / actuals.length);
  return {
    persistence: { mae: maeOf(pers), rmse: rmseOf(pers) },
    rf: { mae: maeOf(rf), rmse: rmseOf(rf) },
  };
}

function predictForest(forest, row) {
  const preds = forest.map((tr) => predictTree(tr, row));
  return preds.reduce((a, b) => a + b, 0) / preds.length;
}

// ---- Public API --------------------------------------------------------------
export function createML() {
  const history = buildHistory();
  const { rfPred, persistencePred, forest } = trainRandomForest(history);
  const { persistence: pMetrics, rf: rfMetrics } = metrics(history, forest);

  state.prediction = {
    current: state.counts().free,
    history,
    rf: rfPred,
    persistence: persistencePred,
    mae: rfMetrics.mae,
    rmse: rfMetrics.rmse,
    maePersist: pMetrics.mae,
    rmsePersist: pMetrics.rmse,
  };

  function refresh() {
    const current = state.counts().free;
    const pct = state.counts().total;
    const last5 = history.slice(Math.max(0, history.length - 5));
    const trend = last5[last5.length - 1] - last5[0];
    // Random-forest estimate: anchor on persistence and nudge with the observed trend
    const rf = clamp(rfPred + (current - state.prediction.current) * 0.3 - trend * 0.04, 0, pct);
    state.prediction = { ...state.prediction, current, rf, persistence: current, trend };
    bus.emit('prediction-changed', state.prediction);
  }

  refresh();

  return {
    history, rfPred,
    metrics: { mae: rfMetrics.mae, rmse: rfMetrics.rmse, maePersist: pMetrics.mae, rmsePersist: pMetrics.rmse },
    refresh,
    get current() { return state.prediction.current; },
    get rf() { return state.prediction.rf; },
  };
}
