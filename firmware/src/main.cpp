// Graviton - lights the one NeoPixel on the low side of the ball, like a marble rolling around the ring.
// Board: LilyPad Arduino 328 running at 16 MHz (PlatformIO board diecimilaatmega328),
// accelerometer: ADXL335 breakout with its own 3.3 V supply (analog).
#include <Arduino.h>
#include "accel.h"
#include "battery.h"
#include "config.h"
#include "ring.h"
#include "tilt.h"

static int lit = NO_LED;
static float stillX, stillY;  // tilt at the last movement
static unsigned long movedAt;
static unsigned long lastLoop;
static float level = 1;  // fade, 0 = off .. 1 = full BRIGHTNESS

// Fades in while the ball moves, fades out IDLE_MS after it stops.
// ponytail: idle only blanks the ring, the board keeps running - sleep the MCU if battery life is still short
static float fade(const Tilt &t, unsigned long now) {
  if (fabs(t.x - stillX) > MOVE || fabs(t.y - stillY) > MOVE) {
    stillX = t.x;
    stillY = t.y;
    movedAt = now;
  }

  unsigned long dt = now - lastLoop;
  lastLoop = now;
  if (now - movedAt < IDLE_MS) {
    return min(1.0f, level + dt / (float)FADE_IN_MS);
  }
  return max(0.0f, level - dt / (float)FADE_OUT_MS);
}

static void logState(long vcc, const Tilt &t) {
  Serial.print("vcc=");
  Serial.print(vcc);
  Serial.print(" x=");
  Serial.print(t.rawX);
  Serial.print(" y=");
  Serial.print(t.rawY);
  Serial.print(" led=");
  Serial.println(lit);
}

// Low battery: blink red, then sleep for good so the LiPo is not drained into deep discharge.
// ponytail: the dark NeoPixels and the sensor's regulator still draw a few mA in sleep, the battery's own
// protection circuit is the last line - switch them off with a MOSFET if the ball is left on for days
static void checkBattery(long vcc) {
  if (!batteryLow(vcc)) {
    return;
  }
  ringLowBattery();
  Serial.print("vcc=");
  Serial.print(vcc);
  Serial.println(" battery low, powering down");
  Serial.flush();
  powerDown();
}

void setup() {
  analogReference(DEFAULT);  // AVcc, readings are converted to mV with the measured vcc
  Serial.begin(SERIAL_BAUD);
  ringBegin();
  checkBattery(readVcc());  // before the wipe, so turning on with a low battery only blinks red
  ringWipe();
}

void loop() {
  unsigned long now = millis();
  long vcc = readVcc();
  checkBattery(vcc);
  Tilt t = readTilt(vcc);

  // the axes read +g when pointing up, so (-x, -y) points to the low side
  lit = pickLed(-t.x, -t.y, lit, LED_COUNT, RING_OFFSET, DEADZONE, HYSTERESIS);
  level = fade(t, now);
  ringShow(lit, level);

  logState(vcc, t);
  delay(LOOP_MS);
}
