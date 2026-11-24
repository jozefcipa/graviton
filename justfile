# Graviton firmware - LilyPad Arduino 328 through an FTDI adapter

# arduino-cli from PATH, else the one bundled with the Arduino IDE
cli := `command -v arduino-cli || echo "/Applications/Arduino IDE.app/Contents/Resources/app/lib/backend/resources/arduino-cli"`
# the board runs at 16 MHz with the Duemilanove 328 bootloader (57600), not the stock 8 MHz LilyPad one
fqbn := "arduino:avr:diecimila:cpu=atmega328"
sketch := "firmware/graviton"
build := "firmware/build"
# first USB serial port, override with `just port=/dev/cu.xxx flash`
port := `ls /dev/cu.usbserial-* /dev/cu.usbmodem* 2>/dev/null | head -1 || true`

default: flash

# install the AVR core and the NeoPixel library into the Arduino sketchbook (once per machine)
setup:
    "{{cli}}" core update-index
    "{{cli}}" core install arduino:avr
    "{{cli}}" lib install "Adafruit NeoPixel@1.15.1"

# compile (run `just setup` first on a fresh machine)
build:
    "{{cli}}" compile --fqbn {{fqbn}} --build-path {{build}} {{sketch}}

# compile and upload
flash: build
    @test -n "{{port}}" || (echo "no board found, plug it in or pass port=/dev/cu.xxx" && exit 1)
    "{{cli}}" upload --fqbn {{fqbn}} --port {{port}} --input-dir {{build}} {{sketch}}

# serial log (restX/restY, dx/dy, led) for tuning
monitor:
    "{{cli}}" monitor --port {{port}} --config baudrate=9600

# list connected boards
ports:
    "{{cli}}" board list

# host check of the LED picking logic
test:
    mkdir -p {{build}} && c++ -std=c++17 firmware/test_tilt.cpp -o {{build}}/test_tilt && {{build}}/test_tilt
