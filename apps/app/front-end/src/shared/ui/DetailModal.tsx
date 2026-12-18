import { useEffect, useRef } from 'react'
import type { KeyboardEvent } from 'react'
import { Icon } from './Icon'
import type { DetailContent } from './modal-context'

/**
 * Accessible detail dialog: locks background scroll, moves focus inside on open,
 * restores it on close, and traps Tab + Escape while open.
 */
export function DetailModal({ detail, onClose }: { detail: DetailContent; onClose: () => void }) {
  const modalRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    modalRef.current?.querySelector<HTMLButtonElement>('button')?.focus()
    return () => {
      document.body.style.overflow = previousOverflow
      previousFocus?.focus()
    }
  }, [])

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'Escape') onClose()
    if (event.key === 'Tab') {
      const buttons = event.currentTarget.querySelectorAll<HTMLButtonElement>('button')
      const first = buttons[0]
      const last = buttons[buttons.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last?.focus()
      }
      if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first?.focus()
      }
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <section
        ref={modalRef}
        className="detail-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="detail-title"
        onClick={event => event.stopPropagation()}
        onKeyDown={onKeyDown}
      >
        <button autoFocus className="icon-button modal-close" aria-label="Fermer" onClick={onClose}>
          <Icon name="close" />
        </button>
        <p className="eyebrow">DÉCOUVRIR EPIVERSE</p>
        <h2 id="detail-title">{detail.title}</h2>
        <p className="detail-description">{detail.description}</p>
        <div className="demo-info">Démonstration front-end · Données fictives · Aucune action externe</div>
        <button className="primary" onClick={onClose}>
          C’est compris<Icon name="check" size={18} />
        </button>
      </section>
    </div>
  )
}
