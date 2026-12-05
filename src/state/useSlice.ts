import { useSyncExternalStore } from 'react'
import { type Slice } from './slice'

export function useSlice<T>(slice: Slice<T>): T {
  return useSyncExternalStore(slice.subscribe, slice.get)
}
