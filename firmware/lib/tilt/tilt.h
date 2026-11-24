#pragma once

constexpr int NO_LED = -1;  // `current` before the first LED is picked

// Picks the LED (0..n-1) that sits in the direction of the (x, y) tilt vector.
// - x, y: tilt in mV, relative to the flat reading
// - current: the LED lit now, NO_LED before the first pick
// - offsetDeg: rotation of LED 0 against the sensor's +X axis
// - deadzone: below this tilt the direction is just noise, so keep `current` (ignored while current is NO_LED)
// - hystDeg: extra degrees past a sector edge before switching, stops flicker on the boundary
int pickLed(float x, float y, int current, int n, float offsetDeg, float deadzone, float hystDeg);
