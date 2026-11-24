#include "accel.h"
#include "config.h"

// The ADXL335 has a 32k output resistance, so after switching the ADC mux the first read is stale - discard it.
static float readAxis(uint8_t pin, long vcc) {
  analogRead(pin);
  delayMicroseconds(200);
  long sum = 0;
  for (int i = 0; i < SAMPLES; i++) {
    sum += analogRead(pin);
  }
  return (float)sum / SAMPLES * vcc / 1023;
}

Tilt readTilt(long vcc) {
  Tilt t;
  t.rawX = readAxis(ACCEL_X, vcc);
  t.rawY = readAxis(ACCEL_Y, vcc);
  t.x = FLIP_X ? REST_X - t.rawX : t.rawX - REST_X;
  t.y = t.rawY - REST_Y;
  return t;
}
