'use client'

import { createContext, useContext } from 'react'

export const AiScanContext = createContext(false)

export function useCanAiScan() {
  return useContext(AiScanContext)
}
