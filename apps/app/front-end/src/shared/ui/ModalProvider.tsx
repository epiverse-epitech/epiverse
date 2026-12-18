import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { ModalContext } from './modal-context'
import type { DetailContent, ModalContextValue } from './modal-context'
import { DetailModal } from './DetailModal'

/** Hosts the single shared detail modal and exposes open/close through context. */
export function ModalProvider({ children }: { children: ReactNode }) {
  const [detail, setDetail] = useState<DetailContent | null>(null)

  const value = useMemo<ModalContextValue>(
    () => ({
      openDetail: setDetail,
      closeDetail: () => setDetail(null),
    }),
    [],
  )

  return (
    <ModalContext.Provider value={value}>
      {children}
      {detail && <DetailModal detail={detail} onClose={() => setDetail(null)} />}
    </ModalContext.Provider>
  )
}
