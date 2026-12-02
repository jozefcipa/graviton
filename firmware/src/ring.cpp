#include "ring.h"
#include "config.h"
#include <Adafruit_NeoPixel.h>

static Adafruit_NeoPixel ring(LED_COUNT, LED_PIN, NEO_GRB + NEO_KHZ800);

// ColorHSV takes the hue as 0..65535 for one full turn of the colour wheel
static constexpr long HUE_FULL_TURN = 65536L;

// Each LED gets its own colour, spread evenly around the colour wheel, so the ring is a rainbow.
static uint32_t color(int led) {
  return ring.gamma32(ring.ColorHSV(led * HUE_FULL_TURN / LED_COUNT));
}

void ringBegin() {
  ring.begin();
  ring.setBrightness(BRIGHTNESS);
}

void ringWipe() {
  for (int i = 0; i < LED_COUNT; i++) {
    ring.setPixelColor(i, color(i));
    ring.show();
    delay(WIPE_STEP_MS);
  }
  delay(WIPE_HOLD_MS);
}

void ringShow(int led, float level) {
  // ponytail: the fade has only BRIGHTNESS steps (8-bit LEDs), so very low values look stepped
  ring.setBrightness(lroundf(BRIGHTNESS * level));
  ring.clear();
  ring.setPixelColor(led, color(led));
  ring.show();
}

void ringLowBattery() {
  ring.setBrightness(BRIGHTNESS);
  for (int i = 0; i < LOW_BATTERY_BLINKS; i++) {
    ring.clear();
    ring.setPixelColor(LOW_BATTERY_LED, LOW_BATTERY_COLOR);
    ring.show();
    delay(BLINK_MS);
    ring.clear();
    ring.show();
    delay(BLINK_MS);
  }
}
