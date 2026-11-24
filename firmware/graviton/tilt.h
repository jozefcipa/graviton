#pragma once
#include <math.h>

// Picks the LED (0..n-1) that sits in the direction of the (x, y) tilt vector.
// - x, y: accelerometer reading minus its level-rest value, in ADC counts
// - current: the LED lit now (-1 = none yet)
// - offsetDeg: rotation of LED 0 against the accelerometer's +X axis
// - deadzone: below this tilt (counts) the direction is just noise, so keep `current`
// - hystDeg: extra degrees past a sector edge before switching, stops flicker on the boundary
inline int pickLed(float x, float y, int current, int n, float offsetDeg, float deadzone, float hystDeg) {
  if (x * x + y * y < deadzone * deadzone) {
    return current < 0 ? 0 : current;
  }

  float sector = 360.0f / n;
  float a = fmodf(atan2f(y, x) * 180.0f / (float)M_PI - offsetDeg + 720.0f, 360.0f);
  int led = (int)(a / sector + 0.5f) % n;
  if (current < 0) {
    return led;
  }

  // angular distance between the tilt and the current LED's centre, 0..180
  float d = fabsf(fmodf(a - current * sector + 540.0f, 360.0f) - 180.0f);
  return d > sector / 2 + hystDeg ? led : current;
}
