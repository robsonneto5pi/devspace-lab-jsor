import { useState } from 'react'
import './SupportFooter.css'

// ─────────────────────────────────────────────────────────────────────────────
// Config — change these constants to customise the PIX key and sponsors
// ─────────────────────────────────────────────────────────────────────────────

const PIX_KEY = 'robson@example.dev'

// Sponsor slots — max 2. Set to empty array to hide the section.
const SPONSORS: Array<{ name: string; url: string; description: string }> = [
  // Example (leave empty for MVP):
  // { name: 'Acme', url: 'https://acme.example.com', description: 'Cloud infrastructure for devs' },
]

// ─────────────────────────────────────────────────────────────────────────────
// Minimal inline SVG QR-code placeholder
// A real deployment would replace this with an actual QR image.
// ─────────────────────────────────────────────────────────────────────────────

function PixQrPlaceholder() {
  // 7×7 finder pattern approximation as SVG rects — purely decorative placeholder
  const cells: Array<[number, number]> = []
  const pattern = [
    [0,0],[1,0],[2,0],[3,0],[4,0],[5,0],[6,0],
    [0,1],[6,1],
    [0,2],[2,2],[3,2],[4,2],[6,2],
    [0,3],[2,3],[4,3],[6,3],
    [0,4],[2,4],[3,4],[4,4],[6,4],
    [0,5],[6,5],
    [0,6],[1,6],[2,6],[3,6],[4,6],[5,6],[6,6],
    // centre data block
    [3,3],
    // bottom-right finder
    [9,9],[10,9],[11,9],[12,9],[13,9],[14,9],[15,9],
    [9,10],[15,10],
    [9,11],[11,11],[12,11],[13,11],[15,11],
    [9,12],[11,12],[13,12],[15,12],
    [9,13],[11,13],[12,13],[13,13],[15,13],
    [9,14],[15,14],
    [9,15],[10,15],[11,15],[12,15],[13,15],[14,15],[15,15],
  ]
  pattern.forEach(([x, y]) => cells.push([x, y]))

  return (
    <div className="support-footer__pix-qr" title={`PIX key: ${PIX_KEY}`}>
      <svg viewBox="0 0 17 17" xmlns="http://www.w3.org/2000/svg">
        {cells.map(([x, y]) => (
          <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill="#000" />
        ))}
      </svg>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// SupportFooter
// ─────────────────────────────────────────────────────────────────────────────

export default function SupportFooter() {
  const [copied, setCopied] = useState(false)

  const handleCopyKey = () => {
    navigator.clipboard.writeText(PIX_KEY).catch(() => {
      const el = document.createElement('input')
      el.value = PIX_KEY
      document.body.appendChild(el)
      el.select()
      document.execCommand('copy')
      document.body.removeChild(el)
    })
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  return (
    <div className="support-footer">
      {/* PIX support */}
      <div className="support-footer__pix">
        <p className="support-footer__pix-msg">
          <strong>JSOr is free &amp; open-source.</strong>
          {' '}If it helps you, consider supporting ☕
        </p>

        <PixQrPlaceholder />

        <div className="support-footer__pix-key-row">
          <span className="support-footer__pix-key">{PIX_KEY}</span>
          <button
            type="button"
            className="support-footer__copy-btn"
            onClick={handleCopyKey}
          >
            {copied ? '✓ Copied' : 'Copy PIX'}
          </button>
        </div>
      </div>

      {/* Sponsors */}
      <div className="support-footer__sponsors">
        <p className="support-footer__sponsors-title">Sponsors</p>
        {SPONSORS.length === 0 ? (
          <p className="support-footer__sponsor-empty">
            Your name here —{' '}
            <a
              href="https://github.com"
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: 'var(--jsor-accent)', textDecoration: 'none' }}
            >
              become a sponsor
            </a>
          </p>
        ) : (
          SPONSORS.slice(0, 2).map((s) => (
            <a
              key={s.url}
              href={s.url}
              target="_blank"
              rel="noopener noreferrer"
              className="support-footer__sponsor-slot"
            >
              <span className="support-footer__sponsor-logo">$</span>
              <span>{s.name} — {s.description}</span>
            </a>
          ))
        )}
      </div>
    </div>
  )
}
