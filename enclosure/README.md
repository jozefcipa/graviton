# Enclosure

[Interactive 3D preview](https://claude.ai/artifact/LJ2UN4dFDSs1xzoUdo3Hxf)

All dimensions are at the top of [`generator/enclosure.ts`](generator/enclosure.ts). Run `just` in this folder for the commands. Every build moves each part into place the way it is done by hand and fails when something collides.

## Printing

| File | On the bed | Supports |
|---|---|---|
| `print/bottom.stl` | flat bottom down | no |
| `print/carrier.stl` | flat side down | no |
| `print/hoop.stl` | upside down, top face on the bed (already turned) | no |

Also needed: 2x M2x3 self-tapping screws for the switch (nothing longer, they would come out of the wall) and foam tape for the battery.

## Assembly

1. Put the switch through the neck and press it outwards into its slot, under the ledge cutout opposite the cable holes.
2. Screw it down with the 2 screws, the screwdriver comes in at an angle through the neck. Tighten them gently.
3. Tape the battery flat onto the floor.
4. Lower the LilyPad onto the ledge. The 2 pegs only fit one way, the cables go down through the cutouts.
5. Lower the carrier with the ring glued onto it, its slots go over the bumps on the neck.
6. Screw the hoop on.
