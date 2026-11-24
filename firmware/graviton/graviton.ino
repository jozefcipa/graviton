// Graviton - lights the one NeoPixel on the low side of the ball, like a marble rolling around the ring.
// Board: LilyPad Arduino 328 running at 16 MHz (arduino:avr:diecimila:cpu=atmega328), accelerometer: ADXL335 breakout with its own 3.3 V supply (analog).
#include <Adafruit_NeoPixel.h>
#include "tilt.h"

#define ACCEL_X A0
#define ACCEL_Y A1
#define LED_PIN 6
#define LED_COUNT 12

// --- tuning knobs ---
#define BRIGHTNESS 26     // 0..255, ~10% of full
#define FADE_IN_MS 500    // fade in time when waking up
#define FADE_OUT_MS 200   // fade out time when going idle
#define IDLE_MS 3000      // ring goes dark after this long without movement
#define MOVE 30           // mV, ~5 deg - a change smaller than this counts as no movement
#define FLIP_X true       // mirrors the direction: this ring is numbered clockwise, the sensor frame runs counterclockwise
#define RING_OFFSET 70    // degrees: measured, USB side is at ~250 deg (after the flip) and LED 0 sits opposite it
#define DEADZONE 40       // mV, ~0.12 g (~7 deg tilt) - below this the last LED stays on
#define HYSTERESIS 6      // degrees past a sector edge before moving to the next LED
#define SAMPLES 16        // ADC reads averaged per axis
#define BANDGAP_MV 1100   // internal reference, 1.0-1.2 V per chip - only matters if Vcc in the log looks off

Adafruit_NeoPixel ring(LED_COUNT, LED_PIN, NEO_GRB + NEO_KHZ800);

float restX, restY;  // level-rest reading in mV, measured at power on
int lit = -1;
long vcc;  // board supply in mV
float stillX, stillY;  // position at the last movement
unsigned long movedAt;
unsigned long lastLoop;
float level = 1;  // fade, 0 = off, 1 = BRIGHTNESS

// Measures the board supply by reading the internal bandgap against it. The sensor runs on its own steady 3.3 V
// while the ADC reference (AVcc) follows USB or the battery, so raw counts drift with the supply - mV do not.
long readVcc() {
  ADMUX = _BV(REFS0) | _BV(MUX3) | _BV(MUX2) | _BV(MUX1);  // reference AVcc, input bandgap
  delay(2);  // bandgap settle
  ADCSRA |= _BV(ADSC);
  while (bit_is_set(ADCSRA, ADSC)) {
  }
  return (long)BANDGAP_MV * 1023 / ADC;
}

// The ADXL335 has a 32k output resistance, so after switching the ADC mux the first read is stale - discard it.
float readAxis(int pin, int samples) {
  analogRead(pin);
  delayMicroseconds(200);
  long sum = 0;
  for (int i = 0; i < samples; i++) {
    sum += analogRead(pin);
  }
  return (float)sum / samples * vcc / 1023;  // mV
}

void setup() {
  // DEFAULT = AVcc, readings are converted to mV with readVcc(), so USB, a full LiPo and a flat one
  // all give the same numbers.
  analogReference(DEFAULT);
  Serial.begin(9600);

  ring.begin();
  ring.setBrightness(BRIGHTNESS);
  ring.show();

  // ponytail: calibrates the level point at power on, so switch it on while it stands on its flat bottom.
  // Hardcode restX/restY from the serial log if that turns out annoying.
  delay(300);  // let the accelerometer settle after power up
  vcc = readVcc();
  restX = readAxis(ACCEL_X, 256);
  restY = readAxis(ACCEL_Y, 256);

  for (int i = 0; i < LED_COUNT; i++) {
    ring.setPixelColor(i, color(i));
    ring.show();
    delay(40);
  }
  delay(200);
}

uint32_t color(int led) {
  return ring.gamma32(ring.ColorHSV(led * 65536L / LED_COUNT));
}

void loop() {
  vcc = readVcc();
  float x = readAxis(ACCEL_X, SAMPLES) - restX;
  float y = readAxis(ACCEL_Y, SAMPLES) - restY;
  if (FLIP_X) {
    x = -x;
  }

  // the axes read +g when pointing up, so (-x, -y) points to the low side
  lit = pickLed(-x, -y, lit, LED_COUNT, RING_OFFSET, DEADZONE, HYSTERESIS);

  // ponytail: idle only blanks the ring, the board keeps running - sleep the MCU if battery life is still short
  if (fabs(x - stillX) > MOVE || fabs(y - stillY) > MOVE) {
    stillX = x;
    stillY = y;
    movedAt = millis();
  }

  // ponytail: the fade has only BRIGHTNESS steps (8-bit LEDs), so very low values look stepped
  unsigned long now = millis();
  unsigned long dt = now - lastLoop;
  lastLoop = now;
  if (now - movedAt < IDLE_MS) {
    level = min(1.0f, level + dt / (float)FADE_IN_MS);
  } else {
    level = max(0.0f, level - dt / (float)FADE_OUT_MS);
  }

  ring.setBrightness(BRIGHTNESS * level + 0.5f);
  ring.clear();
  ring.setPixelColor(lit, color(lit));
  ring.show();

  Serial.print("vcc=");
  Serial.print(vcc);
  Serial.print(" restX=");
  Serial.print(restX);
  Serial.print(" restY=");
  Serial.print(restY);
  Serial.print(" dx=");
  Serial.print(x);
  Serial.print(" dy=");
  Serial.print(y);
  Serial.print(" led=");
  Serial.println(lit);

  delay(20);
}
