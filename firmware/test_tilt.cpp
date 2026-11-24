// Host check for the LED picking: c++ -std=c++17 firmware/test_tilt.cpp -o /tmp/t && /tmp/t
#include <cassert>
#include <cstdio>
#include "graviton/tilt.h"

int main() {
  // 12 LEDs, 30 deg sectors, LED 0 on +x
  assert(pickLed(100, 0, -1, 12, 0, 12, 6) == 0);
  assert(pickLed(0, 100, -1, 12, 0, 12, 6) == 3);
  assert(pickLed(-100, 0, -1, 12, 0, 12, 6) == 6);
  assert(pickLed(0, -100, -1, 12, 0, 12, 6) == 9);
  assert(pickLed(100, -1, -1, 12, 0, 12, 6) == 0);  // wraps at 360

  // always one LED: flat keeps the last one, flat at boot gives LED 0
  assert(pickLed(3, 3, 7, 12, 0, 12, 6) == 7);
  assert(pickLed(0, 0, -1, 12, 0, 12, 6) == 0);

  // hysteresis: 18 deg is past the 15 deg edge but inside the 6 deg margin, 25 deg is not
  float r = 100;
  assert(pickLed(r * cosf(18 * M_PI / 180), r * sinf(18 * M_PI / 180), 0, 12, 0, 12, 6) == 0);
  assert(pickLed(r * cosf(25 * M_PI / 180), r * sinf(25 * M_PI / 180), 0, 12, 0, 12, 6) == 1);
  assert(pickLed(r * cosf(-25 * M_PI / 180), r * sinf(-25 * M_PI / 180), 0, 12, 0, 12, 6) == 11);

  // offset rotates the ring: LED 0 at 90 deg
  assert(pickLed(0, 100, -1, 12, 90, 12, 6) == 0);

  // tilt size does not matter, only direction (supply-voltage independent)
  assert(pickLed(50, 50, -1, 12, 0, 12, 6) == pickLed(200, 200, -1, 12, 0, 12, 6));

  puts("ok");
}
