#include "battery.h"
#include "config.h"

// After switching the ADC input to the bandgap it needs a moment before its voltage is stable.
static constexpr unsigned long BANDGAP_SETTLE_MS = 2;

long readVcc() {
  ADMUX = _BV(REFS0) | _BV(MUX3) | _BV(MUX2) | _BV(MUX1);  // reference AVcc, input bandgap (ATmega328 datasheet)
  delay(BANDGAP_SETTLE_MS);
  ADCSRA |= _BV(ADSC);
  while (bit_is_set(ADCSRA, ADSC)) {
  }
  // bandgap = Vcc * ADC / ADC_MAX, solved for Vcc
  return BANDGAP_MV * ADC_MAX / ADC;
}

bool batteryLow(long vcc) {
  static float avg;
  static bool started = false;
  static bool low = false;

  // start from the first reading, so the average does not have to climb up from 0 after reset
  if (!started) {
    avg = vcc;
    started = true;
  }
  avg += (vcc - avg) * VCC_SMOOTHING;

  if (avg < LOW_BATTERY_MV) {
    low = true;
  } else if (avg > BATTERY_OK_MV) {
    low = false;
  }
  return low;
}
