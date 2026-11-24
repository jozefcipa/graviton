#pragma once

// Board supply in mV, measured by reading the internal bandgap against it.
long readVcc();

// True once the smoothed supply drops below LOW_BATTERY_MV, false again above BATTERY_OK_MV.
bool batteryLow(long vcc);
