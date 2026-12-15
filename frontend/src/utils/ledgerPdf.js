function loadImage(src) {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null)
      return
    }
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + w - r, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + r)
  ctx.lineTo(x + w, y + h - r)
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  ctx.lineTo(x + r, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - r)
  ctx.lineTo(x, y + r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.closePath()
}

function wrapText(ctx, text, maxWidth) {
  const words = String(text || '').split(/\s+/)
  const lines = []
  let line = ''
  for (const w of words) {
    const test = line ? `${line} ${w}` : w
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line)
      line = w
    } else {
      line = test
    }
  }
  if (line) lines.push(line)
  return lines.length ? lines : ['—']
}

function buildPdfFromJpegPages(pages) {
  const encoder = new TextEncoder()
  const chunks = []
  let offset = 0

  const pushStr = (s) => {
    const bytes = encoder.encode(s)
    chunks.push(bytes)
    offset += bytes.length
  }
  const pushBytes = (bytes) => {
    chunks.push(bytes)
    offset += bytes.length
  }

  // Object numbering:
  // 1: Catalog, 2: Pages
  // For each page i (0..n-1):
  //   pageObj = 3 + i*3
  //   imgObj  = 4 + i*3
  //   contObj = 5 + i*3
  const offsets = []
  const pageCount = pages.length
  const totalObjs = 2 + pageCount * 3

  pushStr('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n')

  // 1: Catalog
  offsets[1] = offset
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n')

  // 2: Pages
  const kids = pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ')
  offsets[2] = offset
  pushStr(`2 0 obj\n<< /Type /Pages /Kids [${kids}] /Count ${pageCount} >>\nendobj\n`)

  const pdfW = 595.28
  const pdfH = 841.89

  pages.forEach((p, i) => {
    const pageId = 3 + i * 3
    const imgId = 4 + i * 3
    const contId = 5 + i * 3

    offsets[pageId] = offset
    pushStr(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pdfW} ${pdfH}] /Resources << /XObject << /Im0 ${imgId} 0 R >> >> /Contents ${contId} 0 R >>\nendobj\n`
    )

    offsets[imgId] = offset
    pushStr(
      `${imgId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${p.width} /Height ${p.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpegBytes.length} >>\nstream\n`
    )
    pushBytes(p.jpegBytes)
    pushStr('\nendstream\nendobj\n')

    const contentStream = `q\n${pdfW} 0 0 ${pdfH} 0 0 cm\n/Im0 Do\nQ\n`
    const contentBytes = encoder.encode(contentStream)
    offsets[contId] = offset
    pushStr(`${contId} 0 obj\n<< /Length ${contentBytes.length} >>\nstream\n`)
    pushBytes(contentBytes)
    pushStr('endstream\nendobj\n')
  })

  const xrefOffset = offset
  pushStr(`xref\n0 ${totalObjs + 1}\n0000000000 65535 f \n`)
  for (let id = 1; id <= totalObjs; id += 1) {
    pushStr(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`)
  }
  pushStr(`trailer\n<< /Size ${totalObjs + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`)

  return new Blob(chunks, { type: 'application/pdf' })
}

function dataUrlToUint8Array(dataUrl) {
  const base64 = dataUrl.split(',')[1]
  const bin = atob(base64)
  const arr = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i += 1) {
    arr[i] = bin.charCodeAt(i)
  }
  return arr
}

function drawWatermark(ctx, W, H, logoImg, bankName) {
  ctx.save()
  ctx.globalAlpha = 0.08
  if (logoImg) {
    // Cover entire content page zoomed
    const scale = Math.max(W / logoImg.width, H / logoImg.height) * 1.08
    const dw = logoImg.width * scale
    const dh = logoImg.height * scale
    ctx.drawImage(logoImg, (W - dw) / 2, (H - dh) / 2, dw, dh)
  } else {
    const upper = String(bankName || '').toUpperCase()
    const cx = W / 2
    const cy = H / 2
    const r = Math.max(W, H) * 0.56
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.fillStyle = upper.includes('STATE BANK') || upper.includes('SBI') ? '#1D4ED8' : '#1D1D1F'
    ctx.fill()
    if (upper.includes('STATE BANK') || upper.includes('SBI')) {
      ctx.beginPath()
      ctx.arc(cx, cy - r * 0.12, r * 0.25, 0, Math.PI * 2)
      ctx.fillStyle = '#FFFFFF'
      ctx.fill()
      ctx.fillRect(cx - r * 0.08, cy + r * 0.05, r * 0.16, r * 0.68)
    }
  }
  ctx.restore()
}

export async function exportLedgerPdf({
  bankName = 'STATE BANK OF INDIA',
  bankLogo = '',
  customerName = '',
  customerEmail = '',
  accountNumber = '',
  phoneNumber = '',
  accountType = 'Savings Account',
  balanceFormatted = '₹0.00',
  entries = [],
}) {
  const W = 1240
  const H = 1754
  const PAD = 72
  const CONTENT_W = W - PAD * 2
  const fontFamily = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'

  const logoImg = await loadImage(bankLogo)
  const generatedOn = new Date().toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })

  const createPageCanvas = (isFirstPage) => {
    const canvas = document.createElement('canvas')
    canvas.width = W
    canvas.height = H
    const ctx = canvas.getContext('2d')

    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(0, 0, W, H)

    drawWatermark(ctx, W, H, logoImg, bankName)

    let y = PAD

    // Header
    if (logoImg) {
      ctx.save()
      ctx.beginPath()
      ctx.arc(PAD + 30, y + 30, 30, 0, Math.PI * 2)
      ctx.closePath()
      ctx.clip()
      ctx.drawImage(logoImg, PAD, y, 60, 60)
      ctx.restore()
    }

    const textX = logoImg ? PAD + 78 : PAD
    ctx.fillStyle = '#1D1D1F'
    ctx.font = `700 26px ${fontFamily}`
    ctx.fillText(bankName, textX, y + 26)

    ctx.fillStyle = '#6E6E73'
    ctx.font = `500 15px ${fontFamily}`
    ctx.fillText(`Official Ledger Statement • Generated ${generatedOn}`, textX, y + 52)

    if (isFirstPage) {
      ctx.textAlign = 'right'
      ctx.fillStyle = '#6E6E73'
      ctx.font = `500 14px ${fontFamily}`
      ctx.fillText('Available Balance', W - PAD, y + 20)

      ctx.fillStyle = '#059669'
      ctx.font = `700 28px ${fontFamily}`
      ctx.fillText(balanceFormatted || '₹0.00', W - PAD, y + 54)
      ctx.textAlign = 'left'
    }

    y += 82
    ctx.strokeStyle = 'rgba(0,0,0,0.1)'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(PAD, y)
    ctx.lineTo(W - PAD, y)
    ctx.stroke()
    y += 26

    if (isFirstPage) {
      // Meta Card
      ctx.save()
      drawRoundedRect(ctx, PAD, y, CONTENT_W, 88, 18)
      ctx.fillStyle = 'rgba(245, 245, 247, 0.85)'
      ctx.fill()
      ctx.strokeStyle = 'rgba(0,0,0,0.06)'
      ctx.stroke()
      ctx.restore()

      const cols = [
        { label: 'Account Holder', val: customerName || '—' },
        { label: 'Account Number', val: accountNumber || '—' },
        { label: 'Registered Mobile', val: phoneNumber || '—' },
        { label: 'Email / Type', val: customerEmail || accountType || '—' },
      ]
      const colW = CONTENT_W / 4
      cols.forEach((c, idx) => {
        const cx = PAD + 22 + idx * colW
        ctx.fillStyle = '#6E6E73'
        ctx.font = `500 13px ${fontFamily}`
        ctx.fillText(c.label, cx, y + 32)
        ctx.fillStyle = '#1D1D1F'
        ctx.font = `600 15px ${fontFamily}`
        const valText = String(c.val).slice(0, 28)
        ctx.fillText(valText, cx, y + 58)
      })
      y += 116
    }

    // Table Header
    ctx.save()
    drawRoundedRect(ctx, PAD, y, CONTENT_W, 46, 12)
    ctx.fillStyle = 'rgba(245, 245, 247, 0.85)'
    ctx.fill()
    ctx.restore()

    ctx.fillStyle = '#6E6E73'
    ctx.font = `600 14px ${fontFamily}`
    ctx.fillText('Date & Time', PAD + 16, y + 29)
    ctx.fillText('Particulars', PAD + 210, y + 29)
    ctx.fillText('Ref / UTR', PAD + 620, y + 29)
    ctx.textAlign = 'right'
    ctx.fillText('Debit', PAD + 850, y + 29)
    ctx.fillText('Credit', PAD + 975, y + 29)
    ctx.fillText('Balance', W - PAD - 16, y + 29)
    ctx.textAlign = 'left'

    y += 56
    return { canvas, ctx, y }
  }

  const pages = []
  let current = createPageCanvas(true)

  const rows = entries || []
  if (rows.length === 0) {
    current.ctx.fillStyle = '#6E6E73'
    current.ctx.font = `500 16px ${fontFamily}`
    current.ctx.textAlign = 'center'
    current.ctx.fillText('No ledger transactions recorded yet.', W / 2, current.y + 60)
    current.ctx.textAlign = 'left'
  } else {
    for (const row of rows) {
      const dir = String(row.direction || '').toUpperCase()
      const isCredit = dir === 'CREDIT'
      const isDebit = dir === 'DEBIT'
      const dateStr = row.createdAt
        ? new Date(row.createdAt).toLocaleString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          })
        : '—'
      const particulars = row.description || row.type || 'Transaction'
      const ref = String(row.referenceId || row.transactionId || '—')
      const amount = row.amountFormatted || row.formattedAmount || ''
      const debitStr = isDebit && amount ? `−${amount}` : '—'
      const creditStr = isCredit && amount ? `+${amount}` : '—'
      const balStr = row.balanceAfterFormatted || '—'

      current.ctx.font = `600 15px ${fontFamily}`
      const lines = wrapText(current.ctx, particulars, 380)
      const rowH = Math.max(52, lines.length * 22 + 24)

      if (current.y + rowH > H - 90) {
        pages.push(current)
        current = createPageCanvas(false)
      }

      const { ctx, y } = current
      ctx.fillStyle = '#6E6E73'
      ctx.font = `500 13px ${fontFamily}`
      ctx.fillText(dateStr, PAD + 16, y + 28)

      ctx.fillStyle = '#1D1D1F'
      ctx.font = `600 15px ${fontFamily}`
      lines.forEach((ln, li) => {
        ctx.fillText(ln, PAD + 210, y + 28 + li * 22)
      })

      ctx.fillStyle = '#6E6E73'
      ctx.font = `500 13px ${fontFamily}`
      ctx.fillText(ref.slice(0, 14), PAD + 620, y + 28)

      ctx.textAlign = 'right'
      ctx.font = `600 15px ${fontFamily}`
      ctx.fillStyle = isDebit ? '#DC2626' : '#6E6E73'
      ctx.fillText(debitStr, PAD + 850, y + 28)

      ctx.fillStyle = isCredit ? '#059669' : '#6E6E73'
      ctx.fillText(creditStr, PAD + 975, y + 28)

      ctx.fillStyle = '#1D1D1F'
      ctx.fillText(balStr, W - PAD - 16, y + 28)
      ctx.textAlign = 'left'

      ctx.strokeStyle = 'rgba(0,0,0,0.06)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(PAD, y + rowH)
      ctx.lineTo(W - PAD, y + rowH)
      ctx.stroke()

      current.y += rowH
    }
  }
  pages.push(current)

  // Footers & JPEG encoding
  const encodedPages = pages.map((p, idx) => {
    p.ctx.fillStyle = '#6E6E73'
    p.ctx.font = `500 13px ${fontFamily}`
    p.ctx.fillText('OrbitPay Banking Ledger', PAD, H - 40)
    p.ctx.textAlign = 'right'
    p.ctx.fillText(`Page ${idx + 1} of ${pages.length} • ${rows.length} entries`, W - PAD, H - 40)
    p.ctx.textAlign = 'left'

    const dataUrl = p.canvas.toDataURL('image/jpeg', 0.92)
    return {
      width: W,
      height: H,
      jpegBytes: dataUrlToUint8Array(dataUrl),
    }
  })

  const pdfBlob = buildPdfFromJpegPages(encodedPages)
  const url = URL.createObjectURL(pdfBlob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${(accountNumber || 'ledger').toLowerCase()}_statement.pdf`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
