// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { create } from 'zustand'

export const useCompass = create<{ bearing: number | null }>(() => ({ bearing: null }))
