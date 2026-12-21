// ============================================================================
//  HiveMQ — committed template (NO real credentials).
//  To link the dashboard to your hivemq cloud broker:
//    1. Create js/mqtt-config.local.js next to this file (gitignored) with
//       your real values  — OR — edit this file locally (never commit it).
//    2. The template defaults to "non configuré" (dashboard stays local).
// ============================================================================
window.MQTT_CONFIG = {
  brokerUrl: '',                                  // wss://<cluster>.s1.eu.hivemq.cloud/mqtt
  username: '',                                  // Access Management → Credentials
  password: '',
  baseTopic: 'iot/groupe05',                     // cahier I.2
  clientId: 'smart-parking-dashboard',
  qos: 1,
};
