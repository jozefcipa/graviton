#include "tilt.h"
#include <math.h>

static constexpr float FULL_TURN = 360.0f;
static constexpr float HALF_TURN = 180.0f;
static constexpr float DEG_PER_RAD = HALF_TURN / (float)M_PI;

// Wraps any angle into 0..360. fmodf keeps the sign of its input, so negative results get one turn added.
static float wrap360(float deg) {
  float w = fmodf(deg, FULL_TURN);
  return w < 0 ? w + FULL_TURN : w;
}

int pickLed(float x, float y, int current, int n, float offsetDeg, float deadzone, float hystDeg) {
  // weak tilt keeps the lit LED, but the first pick after reset always follows the tilt, however small
  if (current != NO_LED && x * x + y * y < deadzone * deadzone) {
    return current;
  }

  float sector = FULL_TURN / n;  // each LED owns the angles within half a sector of its centre
  float a = wrap360(atan2f(y, x) * DEG_PER_RAD - offsetDeg);
  int led = lroundf(a / sector) % n;  // nearest LED centre, % n folds 360 deg back onto LED 0
  if (current == NO_LED) {
    return led;
  }

  // angular distance between the tilt and the current LED's centre, the shortest way round (0..180)
  float d = fabsf(wrap360(a - current * sector + HALF_TURN) - HALF_TURN);
  // switch only once the tilt is past the current sector's edge by more than the hysteresis
  return d > sector / 2 + hystDeg ? led : current;
}
