#pragma once
#include <Arduino.h>

// --- wiring ---
constexpr uint8_t ACCEL_X = A0;
constexpr uint8_t ACCEL_Y = A1;
constexpr uint8_t LED_PIN = 6;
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
constexpr bool FLIP_X = true;           // mirrors the direction: the ring is numbered clockwise, the sensor frame runs counterclockwise
constexpr float RING_OFFSET = 70;       // degrees: measured, USB side is at ~250 deg (after the flip) and LED 0 sits opposite it
constexpr float DEADZONE = 40;          // mV, ~0.12 g (~7 deg tilt) - below this the last LED stays on
constexpr float HYSTERESIS = 6;         // degrees past a sector edge before moving to the next LED

// --- sensor ---
constexpr long ADC_MAX = 1023;          // 10-bit ADC, a reading of ADC_MAX means the input is at the reference (AVcc)
constexpr int SAMPLES = 16;             // ADC reads averaged per axis
constexpr long BANDGAP_MV = 1100;       // internal reference, 1.0-1.2 V per chip - changing it rescales REST_X/Y too
constexpr float REST_X = 1662;          // mV, sensor reading with the ball standing on its flat bottom (avg of 3 boots)
constexpr float REST_Y = 1637;          // re-measure with `just monitor` if the sensor, board or BANDGAP_MV changes

// --- battery ---
#ifndef LOW_BATTERY_MV
#define LOW_BATTERY_MV 3600             // vcc as logged - this board's vcc reads ~3% high (5209 on 5 V USB)
#endif
constexpr long BATTERY_OK_MV = LOW_BATTERY_MV + 100;  // hysteresis, so it does not flip back on a voltage bump
// Weight of each new vcc sample in the running average: 1/20, so it averages over the last ~20 loops (~1 s).
// The LEDs pull the battery down in short dips, which must not trigger the low battery mode on their own.
constexpr float VCC_SMOOTHING = 0.05f;
constexpr int LOW_BATTERY_LED = 6;      // the LED at the USB port, where it gets charged
constexpr uint32_t LOW_BATTERY_COLOR = 0xFF0000;    // red, packed 0xRRGGBB
constexpr unsigned long BLINK_PERIOD_MS = 1000;     // one low battery blink per second
constexpr unsigned long BLINK_ON_MS = 150;          // short flash, so the blinking itself barely drains the battery
