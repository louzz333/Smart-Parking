// ============================================================================
//  HiveMQ MQTT connection — dashboard ↔ Cloud (Projet 05, cahier I.2).
//  Contract topics (iot/groupe05/):
//    telemetry · status · alerts · rfid · commands · ack · predictions
//
//  The dashboard connects through `mqtt.min.js` (UMD, vendored) over a
//  secure WebSocket (wss://host:8884/mqtt) — TLS required by HiveMQ Cloud.
//  Credentials live in js/mqtt-config.js (committed template, empty) and
//  js/mqtt-config.local.js (gitignored, your real values).
// ============================================================================

export function createMqttConnection({ onState, onPrediction, onAlert } = {}) {
  const config = window.MQTT_CONFIG || {};
  const base = config.baseTopic || 'iot/groupe05';
  const clientId = config.clientId || 'smart-parking-dashboard';
  let client = null;
  let status = 'not-configured'; // not-configured | connecting | connected | disconnected | error

  function setStatus(s) {
    if (status === s) return;
    status = s;
    onState?.(s, clientId);
  }

  function isConfigured() {
    return !!(config.brokerUrl && config.brokerUrl.indexOf('wss://') === 0);
  }

  function safeParse(payload) {
    try { return JSON.parse(payload.toString()); } catch { return null; }
  }

  function connect() {
    if (!isConfigured()) {
      setStatus('not-configured');
      return;
    }
    if (typeof window.mqtt === 'undefined') {
      setStatus('error');
      console.error('[mqtt] mqtt.min.js is not loaded');
      return;
    }
    if (client) return; // already connected or trying
    setStatus('connecting');

    try {
      client = window.mqtt.connect(config.brokerUrl, {
        username: config.username || undefined,
        password: config.password || undefined,
        clientId,
        clean: false,
        keepalive: 30,
        reconnectPeriod: 3000,
        protocolVersion: 4,
        will: {
          topic: `${base}/status`,
          payload: JSON.stringify({ status: 'offline', device: 'smart-parking-dashboard', ts: Date.now() }),
          qos: 1,
          retain: true,
        },
      });
    } catch (e) {
      console.error('[mqtt] connect failed', e);
      client = null;
      setStatus('error');
      return;
    }

    client.on('connect', () => {
      setStatus('connected');
      client.subscribe(`${base}/predictions`, { qos: 1 }, (err) => err && console.warn('[mqtt] subscribe predictions', err));
      client.subscribe(`${base}/alerts`, { qos: 1 }, (err) => err && console.warn('[mqtt] subscribe alerts', err));
      publish('status', { status: 'online', device: 'smart-parking-dashboard', ts: Date.now() }, 0);
    });

    client.on('message', (topic, payload) => {
      const t = topic.toString();
      const parsed = safeParse(payload);
      if (!parsed) return;
      if (t.endsWith('/predictions')) onPrediction?.(parsed);
      else if (t.endsWith('/alerts')) onAlert?.(parsed);
    });

    client.on('offline', () => setStatus('disconnected'));
    client.on('close', () => setStatus('disconnected'));
    client.on('error', (err) => {
      console.warn('[mqtt] error:', err && err.message ? err.message : err);
      setStatus('error');
    });
    client.on('reconnect', () => setStatus('connecting'));
  }

  function publish(topic, obj, qos = 1) {
    if (!client || status !== 'connected') return;
    try {
      client.publish(`${base}/${topic}`, JSON.stringify(obj), { qos });
    } catch (e) {
      console.warn('[mqtt] publish failed:', e);
    }
  }

  return {
    connect,
    status: () => status,
    isConnected: () => status === 'connected',
    baseTopic: base,

    publishTelemetry(data) {
      publish('telemetry', { ts: Date.now(), device: 'smart-parking-dashboard', ...data }, 1);
    },

    publishPrediction(p) {
      if (!p) return;
      publish('predictions', {
        ts: Date.now(),
        model: 'SmartParkingRandomForest',
        version: '1.0.0',
        horizon_minutes: 30,
        current: Math.round(p.current ?? 0),
        rf: Math.round(p.rf ?? 0),
        persistence: Math.round(p.persistence ?? 0),
        mae: typeof p.mae === 'number' ? Math.round(p.mae * 100) / 100 : null,
        rmse: typeof p.rmse === 'number' ? Math.round(p.rmse * 100) / 100 : null,
      }, 1);
    },

    publishRFID(role, result) {
      publish('rfid', { ts: Date.now(), role: role || 'unknown', result: result || 'denied' }, 0);
    },

    publishAlert(a) {
      publish('alerts', { ts: Date.now(), ...(typeof a === 'object' ? a : { msg: String(a) }) }, 1);
    },

    disconnect() {
      try { client?.end(true); } catch {}
      client = null;
      setStatus('not-configured');
    },
  };
}
