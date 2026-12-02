#include "battery.h"
#include "config.h"
#include <avr/sleep.h>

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

  // start from the first reading, so the average does not have to climb up from 0 after reset
  if (!started) {
    avg = vcc;
    started = true;
  }
  avg += (vcc - avg) * VCC_SMOOTHING;
  return avg < LOW_BATTERY_MV;
}

void powerDown() {
  ADCSRA &= ~_BV(ADEN);  // the ADC draws current even in sleep
  set_sleep_mode(SLEEP_MODE_PWR_DOWN);
  cli();  // no interrupt may wake it, only a reset
  sleep_enable();
  sleep_cpu();
}
