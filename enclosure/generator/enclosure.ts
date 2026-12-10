// Graviton enclosure. Commands: run `just` one folder up
//
// Three printed parts, no glue:
//   bottom  - ball with flat bottom, switch pocket, threaded neck with a ledge + 2 pegs for the LilyPad
//   carrier - sits on the board, keyed to the neck so it never turns, clamps the board, the ring is glued onto its shelf
//   hoop    - plain threaded collar, presses the carrier flange down
// The ring and the board never rotate against each other, so the wires between them never twist.
import { pathToFileURL } from 'node:url'
import { box, CrossSection, cyl, main, Manifold, revolve, SEG, thread as threadFrom, union, type M, type Model, type Segment, type Vec3 } from './kit.ts'

// All dimensions in mm. Measure your real parts and tweak these.
export const P = {
  fit: 0.3, // print clearance around the boards
  wall: 2, // shell wall
  floor: 2,
  R: 37, // outer sphere radius (74 mm ball)
  topRim: 5, // width of the hoop's flat top face around the ring - bigger = less of the sphere cut off at the top

  board: { d: 50, t: 1.6 }, // LilyPad Arduino 328 main board
  // sewing petal holes, evenly spaced, hole 0 at +x (rotate with `offset` to match your board)
  holes: { n: 22, r: 22.5, d: 2.6, offset: 0 },
  // pegs through these petal holes - pick petals without solder blobs. Not opposite, so the board only fits one way.
  // With hole 0 at the middle FTDI header petal: 3 = D3, 13 = D11, clear of the header and the +/-/D5/A0/A1 wires
  pegs: { d: 2.4, idx: [3, 13], above: 0.8 }, // d = hole d minus 0.2 clearance
  through: [8, 9, 10], // cables pass down through these holes into the ball, the carrier is cut over them
  ledgeExtra: 1, // the ledge is cut away this many petals further on each side of `through`, and the same on the opposite side
  ring: { d: 50, id: 35, t: 1.6, ledH: 1.6 }, // NeoPixel ring
  clear: 4, // space between the board top and the ring underside (accelerometer, header, wires)
  battery: { t: 10, w: 20, l: 31 }, // 952030 LiPo, lies flat on the floor
  boardZ: 38, // board underside above the table, sets the height of the ball

  wires: { down: 4, r: [21.5, 24.3] }, // solder joints and cables under the board, around the petals above the ledge cutouts. MEASURE: how far they stick down
  seat: 4, // how far the ledge reaches under the board edge
  thread: { pitch: 2.5, depth: 1, len: 8, fit: 0.35, neck: 3 }, // 45 deg trapezoid thread, neck = wall under the thread root
  gap: 0.4, // hoop bottom stays this far above the shoulder, so the hoop clamps the carrier, not the shell

  // carrier
  contact: 1, // how far the carrier presses onto the board edge (keep clear of the accelerometer)
  flange: 1.5,
  tube: 1, // wall of the ring holder, also the snap arm thickness
  ringFit: 0.15,
  shelf: { r: 20, t: 1.5 }, // ring shelf: inner radius (ring id is 17.5) and thickness
  keys: { angles: [105, 285], w: 3.5, h: 1.5 }, // bumps on the neck top, slots open through the carrier flange

  // SPDT slide switch with an M2 mounting flange (datasheet: body 11.4 x 5.9, flange 19.4 x 4.8, actuator 3 x 3 x 6,
  // 3.2 travel). The flange screws flat against a plate on the inside of the wall (2x M2x3 self-tapping, 15 apart).
  // Sits right under the thread, centred on the ledge cutout opposite the cable holes so it can be reached from above; top = gap between the body clearance and the shoulder.
  // d = body depth from the flange top, flT = flange plate + its bosses, actH = actuator height above the flange,
  // slotFit = actuator slot clearance (total, both directions), stickOut = how far the actuator tip pokes out of the ball,
  // slotWall = wall left around the slot, the rest is scooped away from the outside at 45 deg, skin = wall left beyond the blind screw holes
  sw: {
    top: 2.5, l: 11.4, w: 5.9, d: 5.3, flL: 19.4, flW: 4.8, flT: 1.2, actW: 3, actT: 3, actH: 6, travel: 3.2,
    fit: 0.3, slotFit: 2.2, slotWall: 1.2, minWall: 1.2, stickOut: 3, screw: { d: 1.6, spacing: 15, len: 3 }, skin: 0.3, plateMargin: 2,
  },
}

// box spanning radius r0..r1 along the +x axis, then turned to angle a
const radial = (r0: number, r1: number, w: number, z0: number, z1: number, a: number) =>
  box(r1 - r0, w, z1 - z0, (r0 + r1) / 2, 0, z0).rotate([0, 0, a])

// Derived (z = 0 is the table)
const { board, ring, battery, thread: T } = P
const boardR = board.d / 2
const boreR = boardR + P.fit // neck inside, board drops in here
const ledgeR = boardR - P.seat
const seatZ = P.boardZ // board underside
const boardTop = seatZ + board.t
const neckTop = boardTop - 0.3 // carrier flange floats 0.3 above the neck, so all clamping goes through the board
const splitZ = neckTop - T.len
const rootR = boreR + T.neck
const crestR = rootR + T.depth
const nutR = crestR + T.fit // hoop bore at the thread crest
const hoopBottom = splitZ + P.gap

const cInR = boardR - P.contact // carrier inner radius at the board
const pocketR = ring.d / 2 + P.ringFit
const tubeOut = pocketR + P.tube
const flangeTop = boardTop + P.flange
const flangeR = rootR // under the nut's minor radius (rootR + fit), so the hoop passes over it
const ringZ = boardTop + P.clear // ring underside
const cTop = ringZ + ring.t // carrier top = ring top
const lipInR = tubeOut + P.fit
const hoopTop = cTop

// sphere centre: hoop's top face is `topRim` wide around the ring
const zc = hoopTop - Math.sqrt(P.R ** 2 - (lipInR + P.topRim) ** 2)
const sphereR = (z: number, R = P.R) => Math.sqrt(Math.max(0, R ** 2 - (z - zc) ** 2))
const arc = (z0: number, z1: number, R = P.R, n = 48) =>
  Array.from({ length: n + 1 }, (_, i) => z0 + ((z1 - z0) * i) / n).map((z): [number, number] => [sphereR(z, R), z])

// Bolt and nut both start on the same pitch grid (z0 - splitZ = k * pitch), so they mesh
const thread = (root: number, z0: number, z1: number) => threadFrom(root, T.depth, T.pitch, z0, z1)

// switch geometry: swFace = the flat plate face the flange top screws against. Set so the actuator pokes out by
// stickOut, but never so far out that the flange corners get closer than minWall to the outside
const S = P.sw
const swHalfL = S.l / 2 + S.fit
const swHalfW = S.w / 2 + S.fit
const flHalfL = S.flL / 2 + S.fit
const flHalfW = S.flW / 2 + S.fit
const swZ = splitZ - S.top - swHalfW
const swFace = Math.min(
  sphereR(swZ) + S.stickOut - S.actH,
  ...[-1, 1].map((s) => Math.sqrt(sphereR(swZ + s * flHalfW) ** 2 - flHalfL ** 2) - S.minWall),
)
const slotL = S.actW + S.travel + S.slotFit
const slotH = S.actT + S.slotFit
const swIn = swFace - S.d - S.fit // inner face of the body, where the pins come out
// blind screw holes: as deep as the plate allows at the hole, minus the skin
const screwDepth = Math.sqrt(sphereR(swZ) ** 2 - (S.screw.spacing / 2) ** 2) - swFace - S.skin
const holeAngle = (i: number) => P.holes.offset + (360 * i) / P.holes.n
const swAngle = holeAngle((Math.min(...P.through) + Math.max(...P.through)) / 2) + 180
// pie slice r0..r1, z0..z1 over the `through` petal holes, half a petal (plus `extra` petals) past the outer ones
const cableSector = (r0: number, r1: number, z0: number, z1: number, extra = 0) => {
  const step = 360 / P.holes.n
  const start = Math.min(...P.through.map(holeAngle)) - step * (extra + 0.5)
  return Manifold.revolve(new CrossSection([[[r0, z0], [r1, z0], [r1, z1], [r0, z1]]], 'EvenOdd'), SEG, (P.through.length + 2 * extra) * step)
    .rotate([0, 0, start])
}

function bottom(): M {
  const outer = revolve([[0, 0], ...arc(0, splitZ), [rootR, splitZ], [rootR, neckTop], [0, neckTop]])
  let b = outer
  // male thread, top turn chamfered at 45 deg so it starts cleanly
  // starts a hair inside the shoulder, so the two really merge
  b = b.add(thread(rootR, splitZ - T.pitch, neckTop).intersect(cyl(T.len + 0.01, crestR + T.len - T.depth, splitZ - 0.01, crestR - T.depth)))

  // cavity: inner sphere, a 45 deg cone in to the neck bore (no supports), the bore, and the ledge with a 45 deg chamfer under it
  let t = 0
  for (let lo = 0, hi = 20, i = 0; i < 60; i++) {
    t = (lo + hi) / 2
    if ((boreR + t) ** 2 + (splitZ - t - zc) ** 2 < (P.R - P.wall) ** 2) {
      lo = t
    } else {
      hi = t
    }
  }
  const ledgeH = 1
  b = b.subtract(revolve([
    [0, P.floor], ...arc(P.floor, splitZ - t, P.R - P.wall), [boreR, splitZ],
    [boreR, seatZ - ledgeH - P.seat - P.fit], [ledgeR, seatZ - ledgeH], [ledgeR, seatZ], [boreR, seatZ],
    [boreR, neckTop + 5], [0, neckTop + 5],
  ]))

  // no ledge around the cable holes: a sector of the ledge is cut away, and the same on the opposite side
  const sector = cableSector(ledgeR - 1, boreR, seatZ - ledgeH - P.seat - P.fit - 0.5, seatZ + 0.01, P.ledgeExtra)
  b = b.subtract(sector.add(sector.rotate([0, 0, 180])))

  // pegs through the petal holes, pointed tip so the board finds them
  const { pegs } = P
  for (const i of pegs.idx) {
    const h = board.t + pegs.above
    const peg = cyl(h - 0.5, pegs.d / 2, seatZ, pegs.d / 2).add(cyl(0.5, pegs.d / 2, seatZ + h - 0.5, pegs.d / 2 - 0.4))
    b = b.add(peg.translate([P.holes.r, 0, 0]).rotate([0, 0, holeAngle(i)]))
  }
  // key bumps on the neck top, they sit in slots under the carrier flange
  for (const a of P.keys.angles) {
    b = b.add(radial(boreR + 0.3, rootR - 0.5, P.keys.w, neckTop - 0.01, neckTop + P.keys.h, a))
  }

  // switch: a plate grown out of the wall with a flat face the flange screws against, the actuator slot and two
  // blind M2 pilot holes through it, and room inside for the body, flange and pins (open towards the inside, so the
  // switch goes in from there). The plate's underside is a flat 45 deg chamfer so it prints without support.
  const plateTop = Math.min(splitZ, swZ + swHalfW + S.plateMargin)
  const plateBot = swZ - swHalfW - S.plateMargin
  const plateW = 2 * flHalfL + 2 * S.plateMargin
  const plate = Manifold.extrude(new CrossSection([[
    [swFace, plateTop], [swFace, plateBot], [swFace + plateBot, 0], [P.R + 1, 0], [P.R + 1, plateTop],
  ]], 'EvenOdd'), plateW).translate([0, 0, -plateW / 2]).rotate([90, 0, 0]).intersect(outer)
  const room = radial(swIn - 10, swFace, 2 * swHalfL, swZ - swHalfW, swZ + swHalfW, 0)
    .add(radial(swIn - 10, swFace, 2 * flHalfL, swZ - flHalfW, swZ + flHalfW, 0))
  const slot = radial(swFace - 0.1, P.R + 2, slotL, swZ - slotH / 2, swZ + slotH / 2, 0)
  // scoop around the slot, flaring out at 45 deg, so the button stands free and a finger gets to it
  const flare = P.R + 2 - swFace - S.slotWall
  const scoop = Manifold.hull([
    radial(P.R + 2 - flare, P.R + 2, slotL, swZ - slotH / 2, swZ + slotH / 2, 0),
    radial(P.R + 2, P.R + 2.01, slotL + 2 * flare, swZ - slotH / 2 - flare, swZ + slotH / 2 + flare, 0),
  ])
  const screws = union([-1, 1].map((s) => Manifold.cylinder(screwDepth + 0.1, S.screw.d / 2, S.screw.d / 2, 24)
    .rotate([0, 90, 0]).translate([swFace - 0.1, (s * S.screw.spacing) / 2, swZ])))
  b = b.add(plate.rotate([0, 0, swAngle])).subtract(union([room, slot, scoop, screws]).rotate([0, 0, swAngle]))
  return b
}

function carrier(): M {
  // profile: contact annulus on the board, flange over the neck (only out to the thread root, so the hoop's thread
  // slides down past it while screwing on), wide shelf the ring is glued to (45 deg underside,
  // prints without support), shallow pocket that centres the ring
  const shelfUnder = ringZ - P.shelf.t
  const chamferZ = Math.max(boardTop, shelfUnder - (cInR - P.shelf.r))
  let c = revolve([
    [cInR, boardTop], [flangeR, boardTop], [flangeR, flangeTop], [tubeOut, flangeTop], [tubeOut, cTop],
    [pocketR, cTop], [pocketR, ringZ], [P.shelf.r, ringZ], [P.shelf.r, shelfUnder], [P.shelf.r + shelfUnder - chamferZ, chamferZ],
    ...(chamferZ > boardTop ? [[cInR, chamferZ] as [number, number]] : []),
  ])
  // key slots for the neck bumps
  for (const a of P.keys.angles) {
    c = c.subtract(radial(boreR + 0.1, flangeR + 1, P.keys.w + 0.6, boardTop - 1, flangeTop + 0.01, a))
  }
  // same cable sector as the ledge, through the shelf, so the ring wires go straight down to the petal holes.
  // The tube and flange stay whole, so the carrier is still one ring.
  c = c.subtract(cableSector(P.shelf.r - 1, pocketR, boardTop - 0.01, ringZ + 0.01))
  // clearance holes for the peg tips
  for (const i of P.pegs.idx) {
    c = c.subtract(cyl(P.pegs.above + 0.5, P.pegs.d / 2 + 0.4, boardTop - 0.01).translate([P.holes.r, 0, 0]).rotate([0, 0, holeAngle(i)]))
  }
  return c
}

function hoop(): M {
  let h = revolve([[0, hoopBottom], ...arc(hoopBottom, hoopTop), [0, hoopTop]])
  h = h.subtract(thread(rootR + T.fit, splitZ - 2 * T.pitch, boardTop))
  h = h.subtract(cyl(1.2, nutR + 1.2, hoopBottom - 0.01, nutR)) // 45 deg lead-in
  h = h.subtract(cyl(flangeTop - boardTop + 0.01, nutR, boardTop - 0.005)) // room for the carrier flange
  return h.subtract(cyl(hoopTop + 1, lipInR, 0)) // lip over the flange, around the ring
}

// Reference only (not printed)
const boardRef = () => cyl(board.t, boardR, seatZ).subtract(union(
  Array.from({ length: P.holes.n }, (_, i) => cyl(board.t + 1, P.holes.d / 2, seatZ - 0.5).translate([P.holes.r, 0, 0]).rotate([0, 0, holeAngle(i)])),
))
const ringRef = () => cyl(ring.t, ring.d / 2, ringZ).subtract(cyl(ring.t + 1, ring.id / 2, ringZ - 0.5)) // preview.html adds the LEDs
const batteryRef = () => box(battery.l, battery.w, battery.t, 0, 0, P.floor + 0.05) // just off the floor, so the faces don't flicker in the preview
const swDir: Vec3 = [Math.cos((swAngle * Math.PI) / 180), Math.sin((swAngle * Math.PI) / 180), 0]
const swSide: Vec3 = [-swDir[1], swDir[0], 0]
const along = (v: Vec3, d: number) => v.map((x) => x * d) as Vec3
const switchRef = () => union([
  radial(swFace - S.d, swFace - 0.01, S.l, swZ - S.w / 2, swZ + S.w / 2, 0),
  radial(swFace - S.flT, swFace - 0.01, S.flL, swZ - S.flW / 2, swZ + S.flW / 2, 0),
]).rotate([0, 0, swAngle])
const leverRef = () => radial(swFace - 0.005, swFace + S.actH, S.actW, swZ - S.actT / 2, swZ + S.actT / 2, 0).translate([0, -S.travel / 2, 0]).rotate([0, 0, swAngle])
const wiresRef = () => {
  const half = cableSector(P.wires.r[0], P.wires.r[1], seatZ - P.wires.down, seatZ - 0.01, P.ledgeExtra - 0.1)
  return half.add(half.rotate([0, 0, 180]))
}

if (screwDepth < S.screw.len - S.flT) {
  throw new Error(`switch screw holes only ${screwDepth.toFixed(1)} mm deep`)
}

export function model(): Model {
  const up = (h: number): Segment[] => [{ move: [0, 0, h] }]
  const outThroughNeck: Segment[] = [{ move: along(swDir, -16) }, { move: [0, 0, 60] }]
  const ledR = (ring.d + ring.id) / 4
  return {
    title: 'Graviton Enclosure',
    parts: [
      { name: 'bottom', label: 'Bottom shell', kind: 'printable', color: 0x3f74c4, solid: bottom() },
      { name: 'carrier', label: 'Carrier', kind: 'printable', color: 0x2fb38a, solid: carrier(), explode: [0, 0, 1.2] },
      { name: 'hoop', label: 'Hoop', kind: 'printable', color: 0xf0a020, solid: hoop(), explode: [0, 0, 2], print: [180, 0, 0] },
      { name: 'board', label: 'LilyPad', kind: 'mockup', color: 0x6a1f7a, solid: boardRef(), explode: [0, 0, 0.6] },
      { name: 'wires', label: 'Wires under the board', kind: 'mockup', color: 0xc8452f, solid: wiresRef(), explode: [0, 0, 0.6], held: 'soldered to the board' },
      { name: 'ring', label: 'NeoPixel ring', kind: 'mockup', color: 0x2a2d33, solid: ringRef(), explode: [0, 0, 1.25], held: 'glued onto the carrier shelf' },
      { name: 'battery', label: 'LiPo 400 mAh', kind: 'mockup', color: 0xb8bec6, solid: batteryRef(), held: 'foam tape on the floor' },
      { name: 'switch', label: 'Slide switch', kind: 'mockup', color: 0xd8dde3, solid: switchRef(), held: '2x M2x3 self-tapping screws (not modelled)' },
      { name: 'lever', label: 'Switch lever', kind: 'mockup', color: 0x8d949c, solid: leverRef(), held: 'part of the switch' },
    ],
    assembly: [
      { parts: ['bottom'] },
      { parts: ['switch', 'lever'], path: outThroughNeck },
      { parts: ['battery'], path: up(60) },
      { parts: ['board', 'wires'], path: up(30) },
      { parts: ['carrier', 'ring'], path: up(30) },
      { parts: ['hoop'], path: [{ move: [0, 0, 15], turn: (360 * 15) / T.pitch }] },
    ],
    uses: [{ what: 'slide the switch', parts: ['lever'], path: [{ move: along(swSide, S.travel) }] }],
    reviewed: [
      { warning: 'overhang:bottom', upTo: 160, why: 'ceiling of the switch room, a short bridge between the walls' },
      { warning: 'overhang:carrier', upTo: 25, why: 'bottoms of the peg clearance holes and key slots, 2 - 4 mm wide' },
      { warning: 'overhang:hoop', upTo: 100, why: 'step above the thread, 0.4 mm wide all around' },
    ],
    leds: Array.from({ length: 12 }, (_, i) => {
      const a = (i * Math.PI) / 6
      return { part: 'ring', at: [ledR * Math.cos(a), ledR * Math.sin(a), ringZ + ring.t] as Vec3, turn: i * 30 }
    }),
    section: { angle: swAngle, at: [0, 0, 22] }, // through the middle of the switch
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main(model())
}
