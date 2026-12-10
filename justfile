# Graviton firmware - LilyPad Arduino 328 through an FTDI adapter, built with PlatformIO (see firmware/platformio.ini)

pio := "pio --no-ansi"
dir := "firmware"
# first USB serial port (so it never picks a Bluetooth one), override with `just port=/dev/cu.xxx flash`
port := `ls /dev/cu.usbserial-* /dev/cu.usbmodem* 2>/dev/null | head -1 || true`

default: flash

# 3D model: just enclosure build / preview / export / check
mod enclosure

# compile (PlatformIO fetches the toolchain and the NeoPixel library on the first run)
build:
    {{pio}} run -d {{dir}}

# compile and upload
flash:
    @test -n "{{port}}" || (echo "no board found, plug it in or pass port=/dev/cu.xxx" && exit 1)
    {{pio}} run -d {{dir}} -t upload --upload-port {{port}}

# serial log (vcc, low, x/y in mV, led) for tuning
monitor:
    {{pio}} device monitor -d {{dir}} -p {{port}}

# list connected boards
ports:
    {{pio}} device list

# host tests of the LED picking logic
test:
    {{pio}} test -d {{dir}} -e native
