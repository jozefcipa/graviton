#pragma once

// Starts the NeoPixel ring.
void ringBegin();

// Plays the startup rainbow wipe.
void ringWipe();

// Lights only `led` in its own colour, `level` 0..1 scales BRIGHTNESS for fading.
void ringShow(int led, float level);

// Blinks LOW_BATTERY_LED red LOW_BATTERY_BLINKS times and leaves the ring dark.
void ringLowBattery();
