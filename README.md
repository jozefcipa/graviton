# Graviton

![The Graviton ball leaning in a circle while the light rolls around its LED ring to the lowest side](docs/hero/hero-dark.webp)

A small ball with a ring of 12 NeoPixels on top. Exactly one LED is lit, always the one on the **lowest side**, so tilting the ball rolls the light around the ring like a marble. Left alone, the light fades out. When the battery gets low, the LED at the USB port blinks red three times and the ball goes to sleep.

## Hardware

| Part | Notes |
|---|---|
| LilyPad Arduino 328 main board | runs at **16 MHz** with the Duemilanove bootloader (not the stock 8 MHz LilyPad one) |
| ADXL335 3-axis analog accelerometer breakout | has its own 3.3 V regulator, only X and Y are used |
| 12 LED NeoPixel ring (WS2812, GRB) | 50 mm outer diameter |
| 952030 LiPo battery | 3.7 V, lies flat on the floor of the ball |
| SPDT slide switch with M2 mounting flange (19.4 mm, 15 mm hole spacing) + 2x M2x3 self-tapping screws | power switch on the side of the ball |
| FTDI USB serial adapter | for flashing and the serial log |

### Wiring

![Wiring schematic](docs/wiring.svg)

## Firmware

Needs [just](https://github.com/casey/just) and [PlatformIO Core](https://platformio.org/install/cli) (`brew install just platformio`). The toolchain and libraries are downloaded on the first build.

```sh
just flash     # build and upload (just port=/dev/cu.xxx flash to pick the port)
just monitor   # serial log at 57600 baud
just test      # host tests of the LED picking logic
just ports     # list connected serial ports
```

The code is in [`firmware/src`](firmware/src), with every tunable value in [`config.h`](firmware/src/config.h). The tilt to LED logic is plain C++ in [`firmware/lib/tilt`](firmware/lib/tilt), so it can be tested without the board.

## How it works

Every loop (~40 ms) the firmware measures the supply voltage, reads the accelerometer, picks an LED and updates the ring.

To see it in action, try the [tilt playground](https://claude.ai/artifact/HZydk166zg1k5tvtiUJPrW): tilt a 3D model of the ball and follow the X / Y readings, the angle math, the deadzone and the hysteresis step by step.

### 1. Reading the tilt

The ADXL335 outputs one analog voltage per axis: about 1650 mV when the axis lies flat, ±330 mV when it points straight up or down. X and Y together give the direction of the tilt. Axes read positive when they point up, so (x, y) points to the high side and the firmware uses (-x, -y) for the low side.

Each axis is averaged over 16 reads. The first read after switching inputs is thrown away, because the sensor's 32 kΩ output is slow to charge the ADC.

### 2. Cancelling out the battery voltage

The ADC measures relative to the board supply Vcc, which changes from 5.2 V on USB to 3.6 V on an empty LiPo, while the sensor runs on its own fixed 3.3 V. The same tilt would therefore give different readings on every power source.

To fix that, the firmware also measures the ATmega328's internal ~1.1 V bandgap reference, which does not depend on Vcc. Combining the two readings cancels Vcc out:

```
Vcc      = 1100 × 1023 / counts_bandgap
V_sensor = counts × Vcc / 1023 = counts × 1100 / counts_bandgap
```

The bandgap differs by up to ±10 % between chips but is constant on one chip, so calibrating on the actual board takes care of it.

### 3. From tilt to LED

The flat reading (`REST_X`, `REST_Y`) is subtracted, then [`pickLed()`](firmware/lib/tilt/tilt.cpp) takes the angle of the tilt with `atan2`, rotates it by `RING_OFFSET` and rounds it to the nearest of the 12 LEDs (30° each). Two rules keep the light from flickering:

- **Deadzone** - below ~7° of tilt the direction is mostly noise, so the lit LED stays where it is. Only the first pick after a reset ignores this.
- **Hysteresis** - the light moves on only once the tilt is 6° past the edge of the current LED's sector.

### 4. Idle fade

After 3 s without the tilt changing by more than ~5° (`MOVE`), the LED fades out. The next movement fades it back in.

### 5. Low battery

The board has no regulator, so the measured Vcc is the LiPo voltage. It is averaged over ~1 s to ignore short dips. Below 3600 mV (about 3.5 V real, this board reads ~3 % high) the LED at the USB port blinks red three times, the ring turns off and the MCU powers down to protect the LiPo from deep discharge. Only a reset or switching the ball off and on wakes it.

The dark NeoPixels and the sensor's regulator still draw a few mA in sleep, so charge the ball soon or switch it off.

## Calibration

The values in `config.h` are measured on this ball. Redo them with a different sensor or board, or a re-glued ring. `just monitor` prints one line per loop:

```
vcc=5209 x=1644.68 y=1624.31 led=2
```

`vcc` is the supply and `x` / `y` the raw sensor output, all in mV.

- **Flat point** - stand the ball on its flat bottom and put `x` / `y` into `REST_X` / `REST_Y`.
- **Ring orientation** - tilt the ball firmly (~45°) towards the USB LED and note `x` / `y`, then do the same towards the opposite LED and subtract the second reading from the first. `RING_OFFSET` is the angle of (-Δx, -Δy) minus the USB LED index × 30°. Fine-tune it by eye in 30° steps.
- **Ring direction** - tilt a quarter turn further in the direction of the startup wipe. If the light ends up on the opposite side, toggle `FLIP_X`.
- **Low battery** - set `LOW_BATTERY_LED` to the `led` logged while tilted towards the USB port. Compare `vcc` with the USB voltage on a multimeter and scale `LOW_BATTERY_MV` by the same ratio.

To try the low battery mode on USB, force the threshold above the USB voltage, then run `just flash` again to restore it:

```sh
PLATFORMIO_BUILD_FLAGS=-DLOW_BATTERY_MV=6000 just flash
```

## Troubleshooting

- **Garbled serial output, wrong LED colours** - the firmware is built for the wrong clock. This LilyPad runs at 16 MHz, so `platformio.ini` must use `board = diecimilaatmega328`.
- **`Serial port busy`** - another monitor still has the port open, close it.
- **The light points the wrong way** - redo the ring calibration above.
