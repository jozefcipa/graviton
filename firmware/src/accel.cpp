#include "accel.h"
#include "config.h"

// The ADXL335 has a 32k output resistance, so after switching the ADC mux the sample capacitor needs time to
// charge to the new input: the first read is stale, discard it and wait a bit.
static constexpr unsigned int MUX_SETTLE_US = 200;

static float readAxis(uint8_t pin, long vcc) {
  analogRead(pin);
  delayMicroseconds(MUX_SETTLE_US);
  long sum = 0;
  for (int i = 0; i < SAMPLES; i++) {
    sum += analogRead(pin);
  }
  return (float)sum / SAMPLES * vcc / ADC_MAX;  // counts -> mV
}

Tilt readTilt(long vcc) {
  Tilt t;
  t.rawX = readAxis(ACCEL_X, vcc);
  t.rawY = readAxis(ACCEL_Y, vcc);
  t.x = FLIP_X ? REST_X - t.rawX : t.rawX - REST_X;
  t.y = t.rawY - REST_Y;
  return t;
}
