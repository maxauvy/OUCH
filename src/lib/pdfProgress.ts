import { useState } from 'react'

/** How far a PDF being made has got: pages done, out of how many. */
export interface PdfProgress {
  done: number
  total: number
}

/** Where the making of a PDF tells how far it has got. Only the button listens: the page around it, with its preview of
 * the report, is not drawn again at each page. */
export interface PdfProgressStore {
  set: (progress: PdfProgress | null) => void
  get: () => PdfProgress | null
  subscribe: (listener: () => void) => () => void
}

function createProgressStore(): PdfProgressStore {
  let value: PdfProgress | null = null
  const listeners = new Set<() => void>()
  return {
    set: (progress) => {
      value = progress
      listeners.forEach((listener) => listener())
    },
    get: () => value,
    subscribe: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

/** A progress store that lives as long as the component. */
export function usePdfProgress(): PdfProgressStore {
  return useState(createProgressStore)[0]
}
