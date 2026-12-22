/*
 * Smart Parking — Projet 05 · Edge firmware (ESP32)
 * Cahier des charges: 6 capteurs, 4 actionneurs, RFID abonné/gestionnaire.
 *
 * Wokwi simulation: wiring diagram in diagram.json, libraries in libraries.txt.
 * The firmware is a standalone reference (mode simulation): it reads the
 * sensors, checks the RFID card, drives the actuators and prints one JSON
 * telemetry line per second on the serial monitor.
 *
 * MQTT cloud publishing is wired through the backend (see docs/mqtt-hivemq.md);
 * the device contract is the JSON telemetry contract consumed by the cloud.
 *
 * Pin map (Wokwi / ESP32 DevKit V1), see diagram.json + README:
 *   HC-SR04  TRIG=GPIO5,   ECHO=GPIO18   (5V VCC)
 *   DHT22    DATA=GPIO4                    (3V3 VCC)
 *   PIR      OUT =GPIO13                  (3V3 VCC)
 *   LDR      AO  =GPIO34 (ADC1_CH6)       (3V3 VCC)
 *   CONTACT  SIG =GPIO35                  (analog/input-only pin)
 *   MFRC522  SS=GPIO26, SCK=GPIO23, MISO=GPIO19, MOSI=GPIO21, RST=GPIO25 (3V3 VCC)
 *   LCD1602  SDA=GPIO16, SCL=GPIO17, I2C  (5V VCC)
 *   SERVO    PWM=GPIO27                  (5V V+)
 *   LED      GPIO22 (green, via 330Ω)     (common GND)
 *   BUZZER   GPIO14 (positive)           (common GND)
 */

#include <Wire.h>
#include <SPI.h>
#include <MFRC522.h>
#include <DHTesp.h>
#include <ESP32Servo.h>
#include <LiquidCrystal_I2C.h>

/* ---------- Pins ---------- */
#define HCSR_TRIG      5
#define HCSR_ECHO      18
#define DHT_PIN        4
#define PIR_PIN        13
#define LDR_PIN        34
#define CONTACT_PIN    35
#define RFID_SS_PIN    26
#define RFID_RST_PIN   25
#define LCD_SDA_PIN    16
#define LCD_SCL_PIN    17
#define SERVO_PIN      27
#define LED_PIN        22
#define BUZZER_PIN     14

/* ---------- Actuators / sensors ---------- */
#define TOTAL_SPOTS    32
Servo barrierServo;
LiquidCrystal_I2C lcd(0x27, 16, 2);
DHTesp dht;
MFRC522 rfid(RFID_SS_PIN, RFID_RST_PIN);

/* ---------- RFID roles (FICTIVE — démonstration uniquement) ---------- */
/* Wokwi / simulator: cards scanned to grant access. Replace these strings
 * with real UIDs on hardware; the cahier des charges does not provide real UIDs. */
static const char *roles[] = {"subscriber", "manager"};
static const int   ROLES_COUNT = 2;

/* ---------- State ---------- */
static unsigned long lastTelemetry = 0;
static unsigned long firstLedBlink = 0;
static bool ledBlinkState = false;
static int   reservedBanks     = 0;
static int   occupiedCount     = 0;
static bool  barrierOpen       = false;

/* ---------- Helpers ---------- */
static float readDistanceCm()
{
  digitalWrite(HCSR_TRIG, LOW);  delayMicroseconds(2);
  digitalWrite(HCSR_TRIG, HIGH); delayMicroseconds(10);
  digitalWrite(HCSR_TRIG, LOW);
  long dur = pulseIn(HCSR_ECHO, HIGH, 30000);   // ~30 ms max
  return (float)dur * 0.0343f / 2.0f;
}

static String readCardRole()
{
  if (rfid.PICC_IsNewCardPresent() && rfid.PICC_ReadCardSerial()) {
    /* Take a stable "hash-like" summary of the card; UUIDs are fictional here.
     * Real hardware should use the real card UID; the cahier does not provide it. */
    char uid[16] = {0};
    for (byte i = 0; i < rfid.uid.size; i++) {
      char buf[4];
      sprintf(buf, "%02X", rfid.uid.uidByte[i]);
      strcat(uid, buf);
    }
    rfid.PICC_HaltA();
    rfid.PCD_StopCrypto1();
    /* Fictive role assignment: UUIDs not matching the known range = unknown */
    if (strncmp(uid, "A100", 4) == 0 || strncmp(uid, "B200", 4) == 0) return "subscriber";
    if (strncmp(uid, "C300", 4) == 0 || strncmp(uid, "D400", 4) == 0) return "manager";
    return "unknown";
  }
  return "";
}

static void buzzer(unsigned long ms)
{
  digitalWrite(BUZZER_PIN, HIGH); delay(ms); digitalWrite(BUZZER_PIN, LOW);
}

static void updateLcd(const String &line1, const String &line2)
{
  lcd.clear();
  lcd.setCursor(0, 0); lcd.print(line1.substring(0, 16));
  lcd.setCursor(0, 1); lcd.print(line2.substring(0, 16));
}

/* ---------- Setup ---------- */
void setup()
{
  Serial.begin(115200);

  pinMode(HCSR_TRIG, OUTPUT);
  pinMode(HCSR_ECHO, INPUT);
  pinMode(PIR_PIN, INPUT);
  pinMode(CONTACT_PIN, INPUT_PULLUP);
  pinMode(LED_PIN, OUTPUT);
  pinMode(BUZZER_PIN, OUTPUT);
  pinMode(RFID_SS_PIN, OUTPUT);

  barrierServo.attach(SERVO_PIN, 500, 2500);
  barrierServo.write(0);                  // barrier closed

  dht.setup(DHT_PIN, DHTesp::DHT22);

  Wire.begin(LCD_SDA_PIN, LCD_SCL_PIN);
  lcd.init();
  lcd.backlight();
  lcd.setCursor(0, 0); lcd.print("Smart Parking");
  lcd.setCursor(0, 1); lcd.print("Bienvenue");

  SPI.begin();
  rfid.PCD_Init();

  digitalWrite(LED_PIN, HIGH);             // green = ready
  lastTelemetry = millis();
}

/* ---------- Main loop ---------- */
void loop()
{
  unsigned long now = millis();

  /* RFID scan (non-blocking, throttled by the loop) */
  String role = readCardRole();
  if (role.length() > 0) {
    if (role == "subscriber" || role == "manager") {
      /* Access granted — open the barrier */
      barrierServo.write(90);
      barrierOpen = true;
      digitalWrite(LED_PIN, HIGH);
      updateLcd("Accès autorisé", role == "manager" ? "Gestionnaire" : "Abonné");
      Serial.print("{\"event\":\"rfid\",\"role\":\""); Serial.print(role);
      Serial.print("\",\"result\":\"granted\"}\n");
    } else {
      /* Unknown badge — refuse, buzzer, error on LCD */
      barrierServo.write(0);
      barrierOpen = false;
      digitalWrite(LED_PIN, LOW);
      buzzer(250);
      updateLcd("Accès refusé", "Badge inconnu");
      Serial.print("{\"event\":\"rfid\",\"role\":\"unknown\",\"result\":\"denied\"}\n");
    }
  }

  /* LED blink when a badge is unknown (alert) */
  if (now - firstLedBlink > 250) {
    firstLedBlink = now;
    ledBlinkState = !ledBlinkState;
  }

  /* Telemetry — 1 line / second */
  if (now - lastTelemetry >= 1000) {
    lastTelemetry = now;

    float temp = dht.getTemperature();
    float hum  = dht.getHumidity();
    int luxRaw = analogRead(LDR_PIN);                        // 0..1023
    float dist = readDistanceCm();
    int pirState = digitalRead(PIR_PIN);
    int contactState = digitalRead(CONTACT_PIN);             // 0 = contact closed
    int occupancyApprox = constrain((int)(dist * 32.0 / 40.0), 0, TOTAL_SPOTS);

    occupiedCount = min(TOTAL_SPOTS, max(0, occupancyApprox));
    int libres = TOTAL_SPOTS - occupiedCount;

    /* status line to the serial monitor (telemetry contract) */
    Serial.print("{\"sensors\":{\"hcsr04_cm\":");
    Serial.print(dist, 1);
    Serial.print(",\"dht22_temp_c\":"); Serial.print(temp, 1);
    Serial.print(",\"dht22_hum_pct\":"); Serial.print(hum, 1);
    Serial.print(",\"ldr_lx\":"); Serial.print(luxRaw, 0);
    Serial.print(",\"pir\":"); Serial.print(pirState);
    Serial.print(",\"contact_barrier\":");
    Serial.print(contactState == LOW ? 1 : 0);
    Serial.print(",\"free_spots\":"); Serial.print(libres);
    Serial.print(",\"occupied_spots\":"); Serial.print(occupiedCount);
    Serial.print("},\"barrier\":"); Serial.print(barrierOpen ? 1 : 0);
    Serial.print("}\n");

    updateLcd("Libres: " + String(libres),
              barrierOpen ? "Barrière: OU" : "Barrière: FERMÉE");
  }

  /* Barrier auto-close after 3 s (life scenario) */
  if (barrierOpen && now - lastTelemetry >= 3000) {
    barrierServo.write(0);
    barrierOpen = false;
  }

  delay(10);
}
