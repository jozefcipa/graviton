# Graviton

A small ball with a ring of 12 NeoPixels on top. Exactly one LED is lit, always the one on the **lowest side**, so tilting the ball rolls the light around the ring like a marble. When the ball is left alone, the light fades out. When the battery gets low, the LED at the USB port blinks red three times and the ball switches itself off.

**[Interactive 3D preview of the enclosure](https://claude.ai/artifact/LJ2UN4dFDSs1xzoUdo3Hxf)**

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

## Enclosure

A parametric model in [`enclosure/generator/enclosure.ts`](enclosure/generator/enclosure.ts), built with [manifold-3d](https://github.com/elalish/manifold). Three printed parts, no glue except for the ring:

- **bottom** - the ball with a flat base, a flat plate the switch screws onto and a threaded neck with a ledge and pegs that hold the LilyPad
- **carrier** - sits on the board, keyed to the neck so it cannot turn, the ring is glued onto its shelf
- **hoop** - a threaded collar that clamps the carrier down

The ring and the board can never rotate against each other, so the wires between them never twist. All dimensions are at the top of the file, measure your parts and tweak them.

```sh
just enclosure preview   # build and open the 3D preview
just enclosure export    # print files into enclosure/print/, only if every check passes
just enclosure check     # is the design free of conflicts and print/ up to date?
```

Printing, screws and assembly are in the [enclosure readme](enclosure/README.md).

## Firmware

Needs [just](https://github.com/casey/just) and [PlatformIO Core](https://platformio.org/install/cli) (`brew install platformio`). PlatformIO downloads the AVR toolchain and Adafruit NeoPixel 1.15.1 into `firmware/.pio` on the first build, there is nothing to install by hand.

```sh
just flash     # build and upload (just port=/dev/cu.xxx flash to pick the port)
just monitor   # serial log at 57600 baud
just test      # host tests of the LED picking logic
just ports     # list connected serial ports
```

### Layout

```
firmware/
├── platformio.ini       board, NeoPixel dependency, native test env
├── src/
│   ├── main.cpp         setup/loop, idle fade, serial log
│   ├── config.h         wiring and every tunable value
│   ├── accel.cpp/.h     reads the accelerometer in mV
│   ├── battery.cpp/.h   measures the supply, low battery detection
│   └── ring.cpp/.h      NeoPixel output: startup wipe, lit LED, red blink
├── lib/tilt/            tilt direction -> LED, plain C++ without Arduino
└── test/test_tilt/      Unity tests for lib/tilt, run on the host
```

## How it works

Every loop (~40 ms) the firmware measures the supply voltage, reads the accelerometer, picks an LED and updates the ring.

### 1. Reading the tilt

The ADXL335 outputs one analog voltage per axis. It measures the reaction to gravity, so an axis pointing straight up reads +1 g, pointing down reads -1 g and lying flat reads 0 g. With its 3.3 V supply that is about **1650 mV at 0 g** and roughly **±330 mV per g**.

Only X and Y are used. Their (x, y) pair is the projection of gravity onto the board plane: its direction tells which way the ball leans, its length how much. Because axes read positive when they point up, (x, y) points to the **high** side, so the firmware uses (-x, -y) for the low side.

Each axis is read 16 times and averaged. The ADXL335 has a 32 kΩ output resistance, which is too slow for the ADC's sample capacitor right after switching inputs, so the first reading after a switch is thrown away and the code waits 200 µs.

### 2. Readings that do not depend on the battery

The ADC does not measure volts, it measures a fraction of its reference, here the board supply Vcc:

```
counts = V_sensor / Vcc × 1023
```

The sensor runs on its own regulated 3.3 V, so its output does not change with the battery, but Vcc does: 5.2 V on USB, 4.2 V on a full LiPo, 3.6 V on an empty one. The same tilt therefore gives different counts on every power source.

The ATmega328 has an internal ~1.1 V bandgap reference that stays the same no matter what Vcc is. Measuring it against Vcc gives the supply voltage:

```
counts_bg = 1100 / Vcc × 1023     →     Vcc = 1100 × 1023 / counts_bg
```

Converting the sensor counts back to millivolts with that Vcc cancels Vcc out completely:

```
V_sensor = counts × Vcc / 1023 = counts × 1100 / counts_bg
```

So the sensor is effectively measured against the fixed bandgap, and the same tilt reads the same millivolts on USB, on a full battery and on an almost empty one. The bandgap varies by ±10 % between chips, but it is constant on one chip, and only the tilt direction is used, so that error cancels out too.

### 3. From tilt to LED

The flat reading (`REST_X`, `REST_Y` in `config.h`, measured on the assembled ball) is subtracted to get the tilt, then [`pickLed()`](firmware/lib/tilt/tilt.cpp) turns it into an LED index:

1. **Angle** - `atan2(y, x)` gives the tilt direction in degrees. `RING_OFFSET` rotates it so LED 0 ends up at 0°, and `FLIP_X` mirrors it when the ring and the sensor's angles turn opposite ways. On this ball the sensor is mounted upside down, which already mirrors it, so `FLIP_X` is off.
2. **Sector** - 12 LEDs split the circle into 30° sectors, the angle is rounded to the nearest LED centre.
3. **Deadzone** - below ~7° of tilt (40 mV) the direction is mostly noise, so the lit LED stays where it is. Exactly one LED is always lit, it never flickers around while the ball stands still.
4. **Hysteresis** - the LED only moves on once the tilt is 6° past the edge of its sector, so it does not flicker between two neighbours on the boundary.
5. **First pick** - right after reset there is no lit LED to keep yet, so the first pick ignores the deadzone and follows the tilt however small it is.

Only the direction of (x, y) matters, never its length, so a different sensor gain or reference error cannot move the light to a wrong LED.

### 4. Idle fade

The firmware remembers where the ball was when it last moved. When the tilt changes by more than `MOVE` (30 mV, ~5°) that position and the time are updated. After 3 s without such a change, the LED fades out in 200 ms. The next movement fades it back in over 500 ms.

The fade scales the ring brightness. The LEDs have 8-bit PWM, so a fade has as many steps as the brightness value: at `BRIGHTNESS` 26 (~10 % of full) that is smooth, at single digits the steps become visible.

### 5. Low battery

The measured Vcc is the LiPo voltage, since the board has no regulator. It is smoothed with a running average over ~1 s, so short dips when the LEDs switch on do not count. Below 3600 mV, during use or right after switching on, the LED at the USB port blinks red three times, then the ring turns off and the MCU goes into power-down sleep. Nothing wakes it except a reset or switching the ball off and on, so a ball left switched on does not drain the LiPo into deep discharge. Switching it back on with a still low battery only blinks red again. The dark NeoPixels and the sensor's regulator still draw a few mA in sleep, so charge it soon or switch it off.

On this board the bandgap reads about 3 % high (5209 mV on 5 V USB), so 3600 measured is about 3.5 V real, the last ~5-10 % of the battery and about where the sensor's own regulator starts to drop out.

## Calibration

The values in `firmware/src/config.h` are measured on this ball. With a different sensor, board or a re-glued ring:

- **Flat point** - stand the ball on its flat bottom, run `just monitor` and put the `x` / `y` values into `REST_X` / `REST_Y`.
- **Ring orientation** - tilt the ball firmly (~45°) towards the USB LED and note `x` / `y`, then towards the LED opposite it. The difference of the two readings points along the ring without depending on the flat point: the angle of (−Δx, −Δy) minus the USB LED index × 30° is `RING_OFFSET`. Then tilt a quarter turn away in the startup wipe direction, if the light ends up on the other side, toggle `FLIP_X`. Fine-tune by eye in 30° steps (one LED), and set `LOW_BATTERY_LED` to the `led` logged while tilted towards the USB port.
- **Low battery** - measure the USB voltage with a multimeter, compare with the `vcc` in the log and scale `LOW_BATTERY_MV` by the same ratio.

The serial log prints one line per loop:

```
vcc=5209 x=1644.68 y=1624.31 led=2
```

`vcc` is the measured supply in mV, `x` / `y` the sensor output in mV (before subtracting the flat point) and `led` the lit LED.

To try the low battery mode on USB, force the threshold above the USB voltage:

```sh
PLATFORMIO_BUILD_FLAGS=-DLOW_BATTERY_MV=6000 just flash   # then `just flash` again to restore
```

## Troubleshooting

- **Garbled serial output, LEDs show wrong colours** - the firmware is built for the wrong clock. This LilyPad runs at 16 MHz, a build for 8 MHz runs everything twice as fast, including the serial baud rate and the NeoPixel timing. `platformio.ini` must use `board = diecimilaatmega328`.
- **`Serial port busy`** - another monitor still has the port open, close it.
- **The light points the wrong way** - redo the ring orientation calibration above.
