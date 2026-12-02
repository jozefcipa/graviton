#pragma once

// Board supply in mV, measured by reading the internal bandgap against it.
long readVcc();

// True when the smoothed supply is below LOW_BATTERY_MV.
bool batteryLow(long vcc);

// Stops the MCU for good to protect the battery from deep discharge. Only a reset or power cycle wakes it.
void powerDown();
