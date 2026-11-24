https://claude.ai/artifact/LJ2UN4dFDSs1xzoUdo3Hxf
## Firmware

Board: LilyPad Arduino 328 running at 16 MHz, so it builds as `arduino:avr:diecimila:cpu=atmega328`, flashed through an FTDI adapter. Needs [just](https://github.com/casey/just) and `arduino-cli` (on PATH, or the one bundled with the Arduino IDE).

```sh
just setup   # once per machine: AVR core + Adafruit NeoPixel 1.15.1
just flash   # build and upload (just port=/dev/cu.xxx flash to pick the port)
just monitor # serial log for tuning RING_OFFSET / FLIP_X
```

`just setup` installs the library with `arduino-cli lib install "Adafruit NeoPixel@1.15.1"` into the Arduino sketchbook (`~/Documents/Arduino/libraries` on macOS). The Arduino IDE Library Manager works too.
