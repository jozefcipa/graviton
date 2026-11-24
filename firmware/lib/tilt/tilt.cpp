#include "tilt.h"
#include <math.h>

int pickLed(float x, float y, int current, int n, float offsetDeg, float deadzone, float hystDeg) {
  // weak tilt keeps the lit LED, but the first pick after reset always follows the tilt, however small
  if (current >= 0 && x * x + y * y < deadzone * deadzone) {
    return current;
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
