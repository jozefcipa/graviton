// Graviton enclosure - parametric model, writes print-ready STLs into ./print (and assembled ones into ./stl for the preview)
// Run: node enclosure.ts
//
// Three printed parts, no glue:
//   bottom  - ball with flat bottom, battery sleeve, switch pocket, threaded neck with a ledge + 2 pegs for the LilyPad
//   carrier - sits on the board, keyed to the neck so it never turns, clamps the board, the ring is glued onto its shelf
//   hoop    - plain threaded collar, presses the carrier flange down
// The ring and the board never rotate against each other, so the wires between them never twist.
import Module from 'manifold-3d'
import { writeFileSync, mkdirSync } from 'node:fs'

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
  through: [8, 9, 10], // no ledge under these holes (and the opposite 3), cables pass down through them into the ball; the carrier is cut only over these
  ring: { d: 50, id: 35, t: 1.6, led: 5, ledH: 1.6, n: 12 }, // NeoPixel ring, LEDs at 0, 30, 60... deg
  clear: 4, // space between the board top and the ring underside (accelerometer, header, wires)
  battery: { t: 10, w: 20, h: 31 }, // 952030 LiPo, stands upright with the wires on top
  holder: { wall: 1.5, h: 12, fit: 0.4 },
  wireGap: 5, // space between the battery top and the board underside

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
  // Sits right under the thread; top = gap between the body clearance and the shoulder.
  // d = body depth from the flange top, flT = flange plate + its bosses, actH = actuator height above the flange,
  // slotFit = actuator slot height minus actT, stickOut = how far the actuator tip pokes out of the ball, skin = wall left beyond the blind screw holes
  sw: {
    angle: 90, top: 1.5, l: 11.4, w: 5.9, d: 5.3, flL: 19.4, flW: 4.8, flT: 1.2, actW: 3, actT: 3, actH: 6, travel: 3.2,
    fit: 0.3, slotFit: 1.6, minWall: 1.2, stickOut: 1.5, screw: { d: 1.6, spacing: 15 }, skin: 0.8, plateMargin: 2,
  },
}

const wasm = await Module()
wasm.setup?.()
const { Manifold, CrossSection } = wasm
type M = InstanceType<typeof Manifold>

const SEG = 160
const cyl = (h: number, r: number, z = 0, r2 = r) => Manifold.cylinder(h, r, r2, SEG).translate([0, 0, z])
const box = (x: number, y: number, z: number, cx = 0, cy = 0, z0 = 0) =>
  Manifold.cube([x, y, z], true).translate([cx, cy, z0 + z / 2])
// box spanning radius r0..r1 along the +x axis, then turned to angle a
const radial = (r0: number, r1: number, w: number, z0: number, z1: number, a: number) =>
  box(r1 - r0, w, z1 - z0, (r0 + r1) / 2, 0, z0).rotate([0, 0, a])
const revolve = (pts: [number, number][]) => Manifold.revolve(new CrossSection([pts], 'EvenOdd'), SEG)
const union = (ms: M[]) => Manifold.union(ms)

// Derived (z = 0 is the table)
const { board, ring, battery, thread: T } = P
const boardR = board.d / 2
const boreR = boardR + P.fit // neck inside, board drops in here
const ledgeR = boardR - P.seat
const seatZ = P.floor + battery.h + P.wireGap // board underside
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

// Single start trapezoid thread with 45 deg flanks. The cross-section at height z is r(t) = f(z - pitch * t / 2pi),
// so extruding the section with a twist of one turn per pitch gives the exact helix. Bolt and nut both start
// on the same pitch grid (z0 - splitZ = k * pitch), so they mesh.
function thread(root: number, z0: number, z1: number): M {
  const { pitch: p, depth: d } = T
  const flat = (p - 2 * d) / 2
  const tooth = (u: number) => {
    u = ((u % p) + p) % p
    if (u < flat) {
      return 0
    }
    if (u < flat + d) {
      return u - flat
    }
    if (u < 2 * flat + d) {
      return d
    }
    return d - (u - 2 * flat - d)
  }
  const n = 180
  const pts = Array.from({ length: n }, (_, i): [number, number] => {
    const t = (2 * Math.PI * i) / n
    const r = root + tooth(z0 - (p * t) / (2 * Math.PI))
    return [r * Math.cos(t), r * Math.sin(t)]
  })
  const h = z1 - z0
  return Manifold.extrude(new CrossSection([pts], 'EvenOdd'), h, Math.ceil((h / p) * 24), (360 * h) / p).translate([0, 0, z0])
}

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
const swIn = swFace - S.d - S.fit // inner face of the body, where the pins come out
// blind screw holes: as deep as the plate allows at the hole, minus the skin
const screwDepth = Math.sqrt(sphereR(swZ) ** 2 - (S.screw.spacing / 2) ** 2) - swFace - S.skin
const holeAngle = (i: number) => P.holes.offset + (360 * i) / P.holes.n
// pie slice r0..r1, z0..z1 over the `through` petal holes, half a petal past the outer ones
const cableSector = (r0: number, r1: number, z0: number, z1: number) => {
  const step = 360 / P.holes.n
  const start = Math.min(...P.through.map(holeAngle)) - step / 2
  return Manifold.revolve(new CrossSection([[[r0, z0], [r1, z0], [r1, z1], [r0, z1]]], 'EvenOdd'), SEG, P.through.length * step)
    .rotate([0, 0, start])
}

function bottom(): M {
  const outer = revolve([[0, 0], ...arc(0, splitZ), [rootR, splitZ], [rootR, neckTop], [0, neckTop]])
  let b = outer
  // male thread, top turn chamfered at 45 deg so it starts cleanly
  b = b.add(thread(rootR, splitZ, neckTop).intersect(cyl(T.len, crestR + T.len - T.depth, splitZ, crestR - T.depth)))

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

  // no ledge under the cable holes: a sector of the ledge is cut away, half a petal past the outer holes, and the same on the opposite side
  const sector = cableSector(ledgeR - 1, boreR, seatZ - ledgeH - P.seat - P.fit - 0.5, seatZ + 0.01)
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

  // battery sleeve on the floor, open top, slots in the wide walls to push the cell out with a finger
  const { holder: H } = P
  const iw = battery.w + H.fit * 2
  const it = battery.t + H.fit * 2
  b = b.add(box(iw + H.wall * 2, it + H.wall * 2, H.h, 0, 0, P.floor - 0.5)
    .subtract(box(iw, it, H.h + 2, 0, 0, P.floor))
    .subtract(box(iw - 8, it + H.wall * 2 + 2, H.h, 0, 0, P.floor + 3)))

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
  const slotL = S.actW + S.travel + 0.6
  const slot = radial(swFace - 0.1, P.R + 2, slotL, swZ - (S.actT + S.slotFit) / 2, swZ + (S.actT + S.slotFit) / 2, 0)
  const screws = union([-1, 1].map((s) => Manifold.cylinder(screwDepth + 0.1, S.screw.d / 2, S.screw.d / 2, 24)
    .rotate([0, 90, 0]).translate([swFace - 0.1, (s * S.screw.spacing) / 2, swZ])))
  b = b.add(plate.rotate([0, 0, S.angle])).subtract(union([room, slot, screws]).rotate([0, 0, S.angle]))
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
const ringRef = () => {
  let r = cyl(ring.t, ring.d / 2, ringZ).subtract(cyl(ring.t + 1, ring.id / 2, ringZ - 0.5))
  const ledR = (ring.d + ring.id) / 4
  for (let i = 0; i < ring.n; i++) {
    r = r.add(box(ring.led, ring.led, ring.ledH, ledR, 0, ringZ + ring.t).rotate([0, 0, (360 * i) / ring.n]))
  }
  return r
}
const batteryRef = () => box(battery.w, battery.t, battery.h, 0, 0, P.floor)
const switchRef = () => union([
  radial(swFace - S.d, swFace - 0.01, S.l, swZ - S.w / 2, swZ + S.w / 2, 0),
  radial(swFace - S.flT, swFace - 0.01, S.flL, swZ - S.flW / 2, swZ + S.flW / 2, 0),
  radial(swFace - 0.01, swFace + S.actH, S.actW, swZ - S.actT / 2, swZ + S.actT / 2, 0).translate([0, -S.travel / 2, 0]),
]).rotate([0, 0, S.angle])

function toSTL(m: M): Buffer {
  const { vertProperties: v, triVerts: t, numProp: n } = m.getMesh()
  const tris = t.length / 3
  const buf = Buffer.alloc(84 + tris * 50)
  buf.writeUInt32LE(tris, 80)
  let o = 84
  for (let i = 0; i < tris; i++) {
    const p = [0, 1, 2].map((k) => [0, 1, 2].map((c) => v[t[i * 3 + k] * n + c]))
    const u = p[1].map((x, c) => x - p[0][c])
    const w = p[2].map((x, c) => x - p[0][c])
    const nx = u[1] * w[2] - u[2] * w[1], ny = u[2] * w[0] - u[0] * w[2], nz = u[0] * w[1] - u[1] * w[0]
    const len = Math.hypot(nx, ny, nz) || 1
    for (const x of [nx / len, ny / len, nz / len, ...p.flat()]) {
      buf.writeFloatLE(x, o)
      o += 4
    }
    o += 2
  }
  return buf
}

const parts: Record<string, M> = {
  bottom: bottom(),
  carrier: carrier(),
  hoop: hoop(),
  'ref-board': boardRef(),
  'ref-ring': ringRef(),
  'ref-battery': batteryRef(),
  'ref-switch': switchRef(),
}

mkdirSync('stl', { recursive: true })
const preview: Record<string, string> = {}
for (const [name, m] of Object.entries(parts)) {
  if (m.isEmpty()) {
    throw new Error(`${name} is empty`)
  }
  const stl = toSTL(m)
  writeFileSync(`stl/${name}.stl`, stl)
  preview[name] = stl.toString('base64')
  const bb = m.boundingBox()
  console.log(name.padEnd(12), `${m.numTri()} tris`, `z ${bb.min[2].toFixed(1)}..${bb.max[2].toFixed(1)}`, `${(m.volume() / 1000).toFixed(1)} cm3`)
}

// print-ready: bottom flat side down, carrier flat side down, hoop upside down (top face on the bed)
mkdirSync('print', { recursive: true })
const onBed = (m: M) => {
  const bb = m.boundingBox()
  return m.translate([-(bb.min[0] + bb.max[0]) / 2, -(bb.min[1] + bb.max[1]) / 2, -bb.min[2]])
}
writeFileSync('print/bottom.stl', toSTL(onBed(parts.bottom)))
writeFileSync('print/carrier.stl', toSTL(onBed(parts.carrier)))
writeFileSync('print/hoop.stl', toSTL(onBed(parts.hoop.rotate([180, 0, 0]))))

// the artifact host only serves known web types, so the preview loads the STLs from a .js file
writeFileSync('preview-data.js', `window.STL = ${JSON.stringify(preview)}\n`)

// check: nothing overlaps when assembled
const pr = parts
const pairs: [string, M, M][] = [
  ['hoop vs bottom/carrier/ring', pr.hoop, union([pr.bottom, pr.carrier, pr['ref-ring']])],
  ['carrier vs bottom/board/ring', pr.carrier, union([pr.bottom, pr['ref-board'], pr['ref-ring']])],
  ['board vs bottom', pr['ref-board'], pr.bottom],
  ['battery vs bottom', pr['ref-battery'], pr.bottom],
  ['switch vs bottom/battery', pr['ref-switch'], union([pr.bottom, pr['ref-battery']])],
]
for (const [what, a, b] of pairs) {
  const hit = a.intersect(b).volume()
  if (hit > 0.001) {
    throw new Error(`collision, ${what}: ${hit.toFixed(3)} mm3`)
  }
}
// and the hoop can be screwed on: walk it up its helix until it is clear of the carrier flange
const fixed = union([pr.bottom, pr.carrier])
for (let dz = 0.25; dz < flangeTop - hoopBottom + 0.5; dz += 0.25) {
  const hit = pr.hoop.rotate([0, 0, (360 * dz) / T.pitch]).translate([0, 0, dz]).intersect(fixed).volume()
  if (hit > 0.001) {
    throw new Error(`hoop jams ${dz.toFixed(2)} mm above its seat: ${hit.toFixed(3)} mm3`)
  }
}
// and everything is actually held: ledge under the board, carrier on it, hoop on the carrier, ring in the carrier
const touch = (a: M, b: M) => a.intersect(b.translate([0, 0, 0.05])).volume() + a.intersect(b.translate([0, 0, -0.05])).volume() > 0
const held: [string, M, M][] = [
  ['board on ledge', pr['ref-board'], pr.bottom],
  ['carrier on board', pr.carrier, pr['ref-board']],
  ['hoop on carrier', pr.hoop, pr.carrier],
  ['ring in carrier', pr['ref-ring'], pr.carrier],
]
for (const [what, a, b] of held) {
  if (!touch(a, b)) {
    throw new Error(`not touching: ${what}`)
  }
}
console.log(`diameter ${(P.R * 2).toFixed(1)} mm, flat bottom Ø${(sphereR(0) * 2).toFixed(1)}, height ${hoopTop.toFixed(1)} mm (LEDs to ${(cTop + ring.ledH).toFixed(1)})`)
console.log(`board z ${seatZ.toFixed(1)}..${boardTop.toFixed(1)}, ring z ${ringZ.toFixed(1)}..${cTop.toFixed(1)}, split z ${splitZ.toFixed(1)}, thread Ø${(crestR * 2).toFixed(1)} x ${T.pitch}, ${(T.len / T.pitch).toFixed(1)} turns`)
console.log(`hoop wall at flange ${(sphereR(flangeTop) - nutR).toFixed(1)} mm`)
console.log(`switch plate face at r ${swFace.toFixed(1)}, actuator out ${(swFace + S.actH - sphereR(swZ)).toFixed(1)} mm, slot ${(S.actW + S.travel + 0.6).toFixed(1)} x ${(S.actT + S.slotFit).toFixed(1)} at z ${swZ.toFixed(1)}, M2 holes ${screwDepth.toFixed(1)} deep`)
if (screwDepth < 2.5) {
  throw new Error(`switch screw holes only ${screwDepth.toFixed(1)} mm deep`)
}
