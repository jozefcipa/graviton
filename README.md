https://claude.ai/artifact/LJ2UN4dFDSs1xzoUdo3Hxf
## Firmware

Board: LilyPad Arduino 328 running at 16 MHz with the Duemilanove bootloader, so PlatformIO builds it as `diecimilaatmega328`, flashed through an FTDI adapter. Needs [just](https://github.com/casey/just) and [PlatformIO Core](https://platformio.org/install/cli) (`brew install platformio`).

```sh
just flash   # build and upload (just port=/dev/cu.xxx flash to pick the port)
just monitor # serial log (vcc, low battery, x/y in mV, lit LED) for tuning
just test    # host tests of the LED picking
```

No manual library install: PlatformIO downloads the AVR toolchain and Adafruit NeoPixel 1.15.1 (`lib_deps` in `firmware/platformio.ini`) into `firmware/.pio` on the first build.

Code: `firmware/src` (`main.cpp` has `setup`/`loop`, all settings are in `config.h`), the pure LED-picking logic is in `firmware/lib/tilt` so the native tests can build it without Arduino.
