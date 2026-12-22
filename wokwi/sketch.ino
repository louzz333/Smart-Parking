// Smart Parking - Projet 05 (ESP32, Wokwi)
// 6 sensors: HC-SR04, IR (simulated by a button), PIR, LDR, DHT22, barrier contact
#include <Wire.h>
#include <SPI.h>
#include <MFRC522.h>
#include <DHT.h>
#include <ESP32Servo.h>
#include <LiquidCrystal_I2C.h>

const int TRIG = 5, ECHO = 18, DHT_PIN = 4, PIR = 13, LDR = 34;
const int IR_ENTRY = 32, CONTACT = 33, EXIT_BTN = 15;
const int SERVO_PIN = 27, LED = 22, BUZZER = 14;
const int SS_PIN = 26, RST_PIN = 25;
const int TOTAL = 32;

MFRC522 rfid(SS_PIN, RST_PIN);
LiquidCrystal_I2C lcd(0x27, 16, 2);
DHT dht(DHT_PIN, DHT22);
Servo barrier;

int occupied = 0;
bool isOpen = false, entering = false;
bool lastIr = HIGH, lastExit = HIGH;
unsigned long openedAt = 0, messageUntil = 0, lastSend = 0;

void show(const String &a, const String &b) {
  lcd.clear();
  lcd.print(a);
  lcd.setCursor(0, 1);
  lcd.print(b);
  messageUntil = millis() + 2000;
}

void event(const char *type, const char *result) {
  Serial.printf("{\"event\":\"%s\",\"result\":\"%s\"}\n", type, result);
}

void openBarrier(bool forEntry) {
  barrier.write(90);
  isOpen = true;
  entering = forEntry;
  openedAt = millis();
}

void closeBarrier() {
  barrier.write(0);
  isOpen = false;
  entering = false;
}

void deny(const char *why) {
  closeBarrier();
  show("Acces refuse", why);
  event("access", "denied");
  for (int i = 0; i < 2; i++) { tone(BUZZER, 1000, 150); delay(250); }
}

void checkBadge() {
  if (!rfid.PICC_IsNewCardPresent() || !rfid.PICC_ReadCardSerial()) return;
  String uid;
  for (byte i = 0; i < rfid.uid.size; i++) {
    if (rfid.uid.uidByte[i] < 16) uid += "0";
    uid += String(rfid.uid.uidByte[i], HEX);
  }
  rfid.PICC_HaltA();

  // Fictitious demo badges: Wokwi blue and green cards
  bool subscriber = uid == "01020304";
  bool manager = uid == "11223344";
  if (!subscriber && !manager) { deny("Badge inconnu"); return; }
  if (occupied >= TOTAL) { deny("Parking plein"); return; }

  openBarrier(true);
  show("Acces autorise", manager ? "Gestionnaire" : "Abonne");
  event("access", "granted");
}

// Manual mode: type a command in the Serial Monitor
void checkCommands() {
  if (!Serial.available()) return;
  String c = Serial.readStringUntil('\n');
  c.trim();
  if (c == "open") openBarrier(false);
  else if (c == "close") closeBarrier();
  else if (c == "full") occupied = TOTAL;
  else if (c == "reset") occupied = 0;
  else { event("command", "unknown"); return; }
  event("command", "ok");
}

float distanceCm() {
  digitalWrite(TRIG, LOW);  delayMicroseconds(2);
  digitalWrite(TRIG, HIGH); delayMicroseconds(10);
  digitalWrite(TRIG, LOW);
  long us = pulseIn(ECHO, HIGH, 30000);
  return us == 0 ? -1 : us * 0.0343 / 2;
}

void sendTelemetry() {
  float temp = dht.readTemperature(), hum = dht.readHumidity();
  float d = distanceCm();
  Serial.printf("{\"free\":%d,\"occupied\":%d,\"spot1_cm\":%.1f,\"spot1_taken\":%d,"
                "\"temp\":%.1f,\"hum\":%.1f,\"light_raw\":%d,\"presence\":%d,"
                "\"ir\":%d,\"barrier_closed\":%d}\n",
                TOTAL - occupied, occupied, d, d > 0 && d < 20,
                temp, hum, analogRead(LDR), digitalRead(PIR),
                digitalRead(IR_ENTRY) == LOW, digitalRead(CONTACT) == LOW);
}

void setup() {
  Serial.begin(115200);
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
  pinMode(PIR, INPUT);
  pinMode(LED, OUTPUT);
  pinMode(BUZZER, OUTPUT);
  pinMode(IR_ENTRY, INPUT_PULLUP);
  pinMode(CONTACT, INPUT_PULLUP);
  pinMode(EXIT_BTN, INPUT_PULLUP);
  barrier.attach(SERVO_PIN, 500, 2400);
  closeBarrier();
  dht.begin();
  Wire.begin(16, 17);
  lcd.init();
  lcd.backlight();
  SPI.begin(23, 19, 21, SS_PIN);  // SCK, MISO, MOSI, SS
  rfid.PCD_Init();
  show("Smart Parking", "Bienvenue");
}

void loop() {
  checkBadge();
  checkCommands();

  // A car passes the IR sensor after a valid badge: count it once
  bool ir = digitalRead(IR_ENTRY);
  if (ir == LOW && lastIr == HIGH && entering && occupied < TOTAL) {
    occupied++;
    entering = false;
    openedAt = millis() - 4000;  // close 1 s later
    event("entry", "counted");
  }
  lastIr = ir;

  bool ex = digitalRead(EXIT_BTN);
  if (ex == LOW && lastExit == HIGH && occupied > 0) {
    occupied--;
    openBarrier(false);
    show("Au revoir", "Sortie");
    event("exit", "counted");
  }
  lastExit = ex;

  if (isOpen && millis() - openedAt >= 5000) closeBarrier();
  digitalWrite(LED, occupied < TOTAL);  // green = places available

  if (millis() - lastSend >= 2000) {
    lastSend = millis();
    sendTelemetry();
  }
  if (millis() > messageUntil) {
    lcd.setCursor(0, 0);
    lcd.printf("Libres: %2d/%2d   ", TOTAL - occupied, TOTAL);
    lcd.setCursor(0, 1);
    lcd.print(occupied >= TOTAL ? "PARKING PLEIN   " : "Presentez badge ");
    messageUntil = millis() + 500;
  }
  delay(20);
}
