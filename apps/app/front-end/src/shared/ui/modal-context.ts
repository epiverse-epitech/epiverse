import { createContext } from 'react'

export interface DetailContent {
  title: string
  description: string
}

export interface ModalContextValue {
  /** Opens the shared detail modal with the given content. */
  openDetail: (detail: DetailContent) => void
  closeDetail: () => void
}

export const ModalContext = createContext<ModalContextValue | null>(null)
