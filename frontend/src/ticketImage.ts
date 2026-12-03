import { downloadBlob, slug } from './calendar'

type TicketInfo = {
  ticketCode: string
  fullName: string
  eventName: string
  when: string
  venue: string | null
}

/** Loads an <svg> element as an image so it can be drawn on a canvas. */
function svgToImage(svg: SVGSVGElement): Promise<HTMLImageElement> {
  const xml = new XMLSerializer().serializeToString(svg)
  const src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Could not draw the QR code.'))
    img.src = src
  })
}

/**
 * Draws the ticket (event, attendee, QR, code) onto a white canvas and downloads it as a PNG,
 * so attendees can show it from their photo gallery without signal at the venue.
 */
export async function downloadTicketImage(svg: SVGSVGElement, t: TicketInfo) {
  const W = 720
  const H = 1040
  const scale = 2 // sharp on phone screens
  const canvas = document.createElement('canvas')
  canvas.width = W * scale
  canvas.height = H * scale
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Your browser cannot create images.')
  ctx.scale(scale, scale)

  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, W, H)
  ctx.textAlign = 'center'
  const font = (weight: number, size: number) => `${weight} ${size}px Geist, system-ui, sans-serif`

  ctx.fillStyle = '#6b6862'
  ctx.font = font(500, 22)
  ctx.fillText('TICKET', W / 2, 70)

  ctx.fillStyle = '#1c1b18'
  ctx.font = font(600, 40)
  ctx.fillText(t.eventName, W / 2, 125, W - 80)

  ctx.fillStyle = '#6b6862'
  ctx.font = font(400, 24)
  ctx.fillText(t.when, W / 2, 170, W - 80)
  if (t.venue) ctx.fillText(t.venue, W / 2, 205, W - 80)

  const qr = await svgToImage(svg)
  const size = 440
  ctx.drawImage(qr, (W - size) / 2, 250, size, size)

  // tear line
  ctx.strokeStyle = '#d3cfc4'
  ctx.setLineDash([10, 8])
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(40, 750)
  ctx.lineTo(W - 40, 750)
  ctx.stroke()

  ctx.fillStyle = '#1c1b18'
  ctx.font = font(600, 34)
  ctx.fillText(t.fullName, W / 2, 815, W - 80)

  ctx.fillStyle = '#6b6862'
  ctx.font = font(500, 20)
  ctx.fillText('Ticket code', W / 2, 880)
  ctx.fillStyle = '#1c1b18'
  ctx.font = `400 19px 'Geist Mono', ui-monospace, monospace`
  ctx.fillText(t.ticketCode, W / 2, 915, W - 60)

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('Could not create the image.')
  downloadBlob(blob, `ticket-${slug(t.eventName)}.png`)
}
