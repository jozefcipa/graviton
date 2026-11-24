// Host tests for the LED picking, run with `just test` (pio test -e native)
#include <math.h>
#include <unity.h>
#include "tilt.h"

// 12 LEDs, 30 deg sectors, LED 0 on +x, deadzone 12, hysteresis 6 deg
static int pick(float x, float y, int current, float offset = 0) {
  return pickLed(x, y, current, 12, offset, 12, 6);
}

static int pickDeg(float deg, int current) {
  return pick(100 * cosf(deg * M_PI / 180), 100 * sinf(deg * M_PI / 180), current);
}

void setUp() {
}

void tearDown() {
}

void test_directions() {
  TEST_ASSERT_EQUAL(0, pick(100, 0, NO_LED));
  TEST_ASSERT_EQUAL(3, pick(0, 100, NO_LED));
  TEST_ASSERT_EQUAL(6, pick(-100, 0, NO_LED));
  TEST_ASSERT_EQUAL(9, pick(0, -100, NO_LED));
  TEST_ASSERT_EQUAL(0, pick(100, -1, NO_LED));  // wraps at 360
}

void test_flat_keeps_one_led() {
  TEST_ASSERT_EQUAL(7, pick(3, 3, 7));    // flat keeps the last one
  TEST_ASSERT_EQUAL(3, pick(0, 5, NO_LED));   // after reset even a tilt inside the deadzone picks its direction
  TEST_ASSERT_EQUAL(6, pick(-5, 0, NO_LED));
}

void test_hysteresis() {
  // 18 deg is past the 15 deg edge but inside the 6 deg margin, 25 deg is not
  TEST_ASSERT_EQUAL(0, pickDeg(18, 0));
  TEST_ASSERT_EQUAL(1, pickDeg(25, 0));
  TEST_ASSERT_EQUAL(11, pickDeg(-25, 0));
}

void test_offset() {
  TEST_ASSERT_EQUAL(0, pick(0, 100, NO_LED, 90));  // LED 0 at 90 deg
}

void test_only_direction_matters() {
  TEST_ASSERT_EQUAL(pick(50, 50, NO_LED), pick(200, 200, NO_LED));
}

int main() {
  UNITY_BEGIN();
  RUN_TEST(test_directions);
  RUN_TEST(test_flat_keeps_one_led);
  RUN_TEST(test_hysteresis);
  RUN_TEST(test_offset);
  RUN_TEST(test_only_direction_matters);
  return UNITY_END();
}
