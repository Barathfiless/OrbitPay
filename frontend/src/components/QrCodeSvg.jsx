import { useMemo } from 'react'

// Compact, dependency-free ISO/IEC 18004 QR Code (Byte mode, EC Level L, Versions 1..8)
const GF_EXP = new Uint8Array(512)
const GF_LOG = new Uint8Array(256)
{
  let x = 1
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x
    GF_LOG[x] = i
    x <<= 1
    if (x & 0x100) x ^= 0x11d
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255]
}

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0
  return GF_EXP[GF_LOG[a] + GF_LOG[b]]
}

function rsGeneratorPoly(ecCount) {
  let poly = [1]
  for (let i = 0; i < ecCount; i++) {
    const factor = [1, GF_EXP[i]]
    const next = new Array(poly.length + 1).fill(0)
    for (let j = 0; j < poly.length; j++) {
      for (let k = 0; k < factor.length; k++) {
        next[j + k] ^= gfMul(poly[j], factor[k])
      }
    }
    poly = next
  }
  return poly
}

function rsEncode(dataBytes, ecCount) {
  const gen = rsGeneratorPoly(ecCount)
  const buf = new Uint8Array(dataBytes.length + ecCount)
  buf.set(dataBytes)
  for (let i = 0; i < dataBytes.length; i++) {
    const coef = buf[i]
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j++) {
        buf[i + j] ^= gfMul(gen[j], coef)
      }
    }
  }
  return Array.from(buf.slice(dataBytes.length))
}

// Version specs for EC Level L (single or dual block groups)
const VERSION_SPECS = [
  null,
  { size: 21, totalData: 19, ecPerBlock: 7, g1Blocks: 1, g1Data: 19, g2Blocks: 0, g2Data: 0, align: [] },
  { size: 25, totalData: 34, ecPerBlock: 10, g1Blocks: 1, g1Data: 34, g2Blocks: 0, g2Data: 0, align: [6, 18] },
  { size: 29, totalData: 55, ecPerBlock: 15, g1Blocks: 1, g1Data: 55, g2Blocks: 0, g2Data: 0, align: [6, 22] },
  { size: 33, totalData: 80, ecPerBlock: 20, g1Blocks: 1, g1Data: 80, g2Blocks: 0, g2Data: 0, align: [6, 26] },
  { size: 37, totalData: 108, ecPerBlock: 26, g1Blocks: 1, g1Data: 108, g2Blocks: 0, g2Data: 0, align: [6, 30] },
  { size: 41, totalData: 136, ecPerBlock: 18, g1Blocks: 2, g1Data: 68, g2Blocks: 0, g2Data: 0, align: [6, 34] },
  { size: 45, totalData: 156, ecPerBlock: 20, g1Blocks: 2, g1Data: 78, g2Blocks: 0, g2Data: 0, align: [6, 22, 38] },
  { size: 49, totalData: 194, ecPerBlock: 24, g1Blocks: 2, g1Data: 97, g2Blocks: 0, g2Data: 0, align: [6, 24, 42] },
]

// Precomputed BCH format strings for EC Level L (01) and masks 0..7
const FORMAT_BITS_L = [
  0x77c4, 0x72f3, 0x7daa, 0x789d, 0x662f, 0x6318, 0x6c41, 0x6976,
]

const VERSION_BITS = {
  7: 0x07c94,
  8: 0x085bc,
}

function generateQrMatrix(text) {
  const utf8 = new TextEncoder().encode(text || 'orbitpay')
  let version = 1
  for (let v = 1; v < VERSION_SPECS.length; v++) {
    // 4-bit mode + 8-bit length + payload bytes + 4-bit terminator -> need 2 overhead bytes
    if (utf8.length + 2 <= VERSION_SPECS[v].totalData) {
      version = v
      break
    }
    version = v
  }

  const spec = VERSION_SPECS[version]
  const bits = []
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1)
  }

  const payload = utf8.slice(0, Math.max(1, spec.totalData - 2))
  pushBits(0b0100, 4) // Byte mode
  pushBits(payload.length, 8)
  for (const b of payload) pushBits(b, 8)
  pushBits(0, Math.min(4, spec.totalData * 8 - bits.length))
  while (bits.length % 8 !== 0) bits.push(0)

  const dataBytes = []
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0
    for (let b = 0; b < 8; b++) byte = (byte << 1) | bits[i + b]
    dataBytes.push(byte)
  }
  const pads = [0xec, 0x11]
  for (let i = 0; dataBytes.length < spec.totalData; i++) {
    dataBytes.push(pads[i % 2])
  }

  // Split into blocks & compute Reed-Solomon EC codewords
  const blocks = []
  let offset = 0
  for (let i = 0; i < spec.g1Blocks; i++) {
    const slice = dataBytes.slice(offset, offset + spec.g1Data)
    offset += spec.g1Data
    blocks.push({ data: slice, ec: rsEncode(slice, spec.ecPerBlock) })
  }
  for (let i = 0; i < spec.g2Blocks; i++) {
    const slice = dataBytes.slice(offset, offset + spec.g2Data)
    offset += spec.g2Data
    blocks.push({ data: slice, ec: rsEncode(slice, spec.ecPerBlock) })
  }

  const interleaved = []
  const maxDataLen = Math.max(spec.g1Data, spec.g2Data)
  for (let i = 0; i < maxDataLen; i++) {
    for (const b of blocks) if (i < b.data.length) interleaved.push(b.data[i])
  }
  for (let i = 0; i < spec.ecPerBlock; i++) {
    for (const b of blocks) interleaved.push(b.ec[i])
  }

  const size = spec.size
  const mat = Array.from({ length: size }, () => Array(size).fill(null))
  const reserved = Array.from({ length: size }, () => Array(size).fill(false))

  const setModule = (r, c, dark, isReserved = true) => {
    if (r < 0 || r >= size || c < 0 || c >= size) return
    mat[r][c] = dark ? 1 : 0
    if (isReserved) reserved[r][c] = true
  }

  const drawFinder = (topR, topC) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = topR + dr
        const c = topC + dc
        if (r < 0 || r >= size || c < 0 || c >= size) continue
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6
        const dark =
          inOuter &&
          (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4))
        setModule(r, c, dark, true)
      }
    }
  }

  drawFinder(0, 0)
  drawFinder(0, size - 7)
  drawFinder(size - 7, 0)

  // Alignment patterns
  const alignCoords = spec.align
  for (const ar of alignCoords) {
    for (const ac of alignCoords) {
      if (reserved[ar][ac]) continue
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dark = Math.max(Math.abs(dr), Math.abs(dc)) === 2 || (dr === 0 && dc === 0)
          setModule(ar + dr, ac + dc, dark, true)
        }
      }
    }
  }

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    setModule(6, i, i % 2 === 0, true)
    setModule(i, 6, i % 2 === 0, true)
  }

  // Dark module + reserve format areas
  setModule(size - 8, 8, true, true)
  for (let i = 0; i < 9; i++) {
    if (i !== 6) {
      reserved[8][i] = true
      reserved[i][8] = true
    }
  }
  for (let i = 0; i < 8; i++) {
    reserved[8][size - 1 - i] = true
    reserved[size - 1 - i][8] = true
  }

  if (version >= 7 && VERSION_BITS[version]) {
    let vbits = VERSION_BITS[version]
    for (let i = 0; i < 18; i++) {
      const bit = Boolean((vbits >> i) & 1)
      const r = Math.floor(i / 3)
      const c = size - 11 + (i % 3)
      setModule(r, c, bit, true)
      setModule(c, r, bit, true)
    }
  }

  // Place data bits (mask 0: (r + c) % 2 === 0)
  const bitStream = []
  for (const byte of interleaved) {
    for (let b = 7; b >= 0; b--) bitStream.push((byte >> b) & 1)
  }

  let bitIdx = 0
  let up = true
  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col--
    for (let i = 0; i < size; i++) {
      const r = up ? size - 1 - i : i
      for (const c of [col, col - 1]) {
        if (!reserved[r][c]) {
          const rawBit = bitIdx < bitStream.length ? bitStream[bitIdx++] : 0
          const masked = rawBit ^ ((r + c) % 2 === 0 ? 1 : 0)
          mat[r][c] = masked
        }
      }
    }
    up = !up
  }

  // Write format info for mask 0 (EC Level L)
  const fmt = FORMAT_BITS_L[0]
  for (let i = 0; i < 15; i++) {
    const bit = Boolean((fmt >> (14 - i)) & 1)
    if (i < 6) mat[8][i] = bit ? 1 : 0
    else if (i === 6) mat[8][7] = bit ? 1 : 0
    else if (i === 7) mat[8][8] = bit ? 1 : 0
    else if (i === 8) mat[7][8] = bit ? 1 : 0
    else mat[14 - i][8] = bit ? 1 : 0

    if (i < 7) mat[size - 1 - i][8] = bit ? 1 : 0
    else mat[8][size - 15 + i] = bit ? 1 : 0
  }

  return mat
}

export default function QrCodeSvg({ value, size = 192, className = '' }) {
  const matrix = useMemo(() => generateQrMatrix(value), [value])
  const count = matrix.length

  return (
    <svg
      width={size}
      height={size}
      viewBox={`-2 -2 ${count + 4} ${count + 4}`}
      shapeRendering="crispEdges"
      role="img"
      aria-label={`UPI QR Code for ${value}`}
      className={`bg-white rounded-xl border border-[#E5E7EB] ${className}`}
    >
      <rect x="-2" y="-2" width={count + 4} height={count + 4} fill="#FFFFFF" />
      {matrix.map((row, r) =>
        row.map((cell, c) =>
          cell ? <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill="#02070B" /> : null
        )
      )}
    </svg>
  )
}
