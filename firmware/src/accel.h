#pragma once

struct Tilt {
  float rawX, rawY;  // sensor output in mV, for re-measuring REST_X/Y
  float x, y;        // tilt relative to flat, mirrored by FLIP_X
};

// Reads the ADXL335. The sensor runs on its own steady 3.3 V while the ADC reference (AVcc) follows USB or the
// battery, so raw counts drift with the supply - converting them to mV with the measured vcc cancels that out.
Tilt readTilt(long vcc);
