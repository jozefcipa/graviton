#include "ring.h"
#include "config.h"
#include <Adafruit_NeoPixel.h>

static Adafruit_NeoPixel ring(LED_COUNT, LED_PIN, NEO_GRB + NEO_KHZ800);

static uint32_t color(int led) {
  return ring.gamma32(ring.ColorHSV(led * 65536L / LED_COUNT));
}

void ringBegin() {
  ring.begin();
  ring.setBrightness(BRIGHTNESS);
  for (int i = 0; i < LED_COUNT; i++) {
    ring.setPixelColor(i, color(i));
    ring.show();
    delay(40);
  }
  delay(200);
}

void ringShow(int led, float level) {
  // ponytail: the fade has only BRIGHTNESS steps (8-bit LEDs), so very low values look stepped
  ring.setBrightness(BRIGHTNESS * level + 0.5f);
  ring.clear();
  ring.setPixelColor(led, color(led));
  ring.show();
}

void ringLowBattery(unsigned long now) {
  ring.setBrightness(BRIGHTNESS);
  ring.clear();
  if (now % 1000 < 150) {
    ring.setPixelColor(LOW_BATTERY_LED, ring.Color(255, 0, 0));
  }
  ring.show();
}
