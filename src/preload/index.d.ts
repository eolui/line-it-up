import type { ProbeApi } from '../shared/probe'

declare global {
  interface Window {
    probe: ProbeApi
  }
}
