#pragma once
#include <Arduino.h>

// --- wiring ---
constexpr uint8_t ACCEL_X = A0;
constexpr uint8_t ACCEL_Y = A1;
constexpr uint8_t LED_PIN = 5;
constexpr int LED_COUNT = 12;

// --- timing ---
constexpr unsigned long LOOP_MS = 20;   // pause at the end of each loop, reading the sensor and logging add ~20 ms more
constexpr unsigned long SERIAL_BAUD = 57600;  // must match monitor_speed in platformio.ini

// --- LEDs ---
constexpr uint8_t BRIGHTNESS = 26;      // 0..255, ~10% of full
constexpr unsigned long WIPE_STEP_MS = 40;  // startup rainbow wipe: delay between lighting each LED
constexpr unsigned long WIPE_HOLD_MS = 200; // startup rainbow wipe: how long the full ring stays lit
constexpr unsigned long FADE_IN_MS = 500;   // fade in time when waking up
constexpr unsigned long FADE_OUT_MS = 200;  // fade out time when going idle
constexpr unsigned long IDLE_MS = 3000;     // ring goes dark after this long without movement
constexpr float MOVE = 30;              // mV, ~5 deg - a change smaller than this counts as no movement

// --- tilt -> LED ---
constexpr bool FLIP_X = false;          // mirrors the direction, set it when the ring and the sensor frame turn opposite ways
constexpr float RING_OFFSET = 139;      // degrees: measured with firm tilts (109), then one LED (30) back by eye
constexpr float DEADZONE = 40;          // mV, ~0.12 g (~7 deg tilt) - below this the last LED stays on
constexpr float HYSTERESIS = 6;         // degrees past a sector edge before moving to the next LED

// --- sensor ---
constexpr long ADC_MAX = 1023;          // 10-bit ADC, a reading of ADC_MAX means the input is at the reference (AVcc)
constexpr int SAMPLES = 16;             // ADC reads averaged per axis
constexpr long BANDGAP_MV = 1100;       // internal reference, 1.0-1.2 V per chip - changing it rescales REST_X/Y too
constexpr float REST_X = 1631;          // mV, sensor reading with the ball standing on its flat bottom
constexpr float REST_Y = 1614.5;        // re-measure with `just monitor` if the sensor, board or BANDGAP_MV changes

// --- battery ---
#ifndef LOW_BATTERY_MV
#define LOW_BATTERY_MV 3600             // vcc as logged, ~3.5 V real (this board's vcc reads ~3% high, 5209 on 5 V USB)
#endif
// Weight of each new vcc sample in the running average: 1/20, so it averages over the last ~20 loops (~1 s).
// The LEDs pull the battery down in short dips, which must not trigger the low battery mode on their own.
constexpr float VCC_SMOOTHING = 0.05f;
constexpr int LOW_BATTERY_LED = 10;     // the LED at the USB port, where it gets charged
constexpr uint32_t LOW_BATTERY_COLOR = 0xFF0000;    // red, packed 0xRRGGBB
constexpr int LOW_BATTERY_BLINKS = 3;              // red blinks before powering down
constexpr unsigned long BLINK_MS = 300;             // each blink is on this long, then off this long
