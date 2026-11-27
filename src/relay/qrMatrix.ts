import QRCode from 'qrcode'

export interface QrMatrix {
  size: number
  isDark: (row: number, col: number) => boolean
}

/**
 * Build a QR module matrix using low error correction so compact patient tags
 * keep a coarse, easy-to-scan module grid.
 */
export function qrMatrix(text: string): QrMatrix {
  const qr = QRCode.create(text, { errorCorrectionLevel: 'L' })
  const { size } = qr.modules
  return {
    size,
    isDark: (row: number, col: number) => Boolean(qr.modules.get(row, col)),
  }
}
