#pragma once

// Starts the NeoPixel ring and plays the rainbow wipe.
void ringBegin();

// Lights only `led` in its own colour, `level` 0..1 scales BRIGHTNESS for fading.
void ringShow(int led, float level);

// Blinks LOW_BATTERY_LED red, short flashes so the blinking itself does not drain the battery.
void ringLowBattery(unsigned long now);
