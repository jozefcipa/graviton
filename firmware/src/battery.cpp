#include "battery.h"
#include "config.h"

long readVcc() {
  ADMUX = _BV(REFS0) | _BV(MUX3) | _BV(MUX2) | _BV(MUX1);  // reference AVcc, input bandgap
  delay(2);  // bandgap settle
  ADCSRA |= _BV(ADSC);
  while (bit_is_set(ADCSRA, ADSC)) {
  }
  return BANDGAP_MV * 1023 / ADC;
}

bool batteryLow(long vcc) {
  static float avg = 0;
  static bool low = false;

  // smooth over ~1 s, the LEDs pull the battery down in short dips
  if (avg == 0) {
    avg = vcc;
  }
  avg += (vcc - avg) * 0.05f;

  if (avg < LOW_BATTERY_MV) {
    low = true;
  } else if (avg > BATTERY_OK_MV) {
    low = false;
  }
  return low;
}
