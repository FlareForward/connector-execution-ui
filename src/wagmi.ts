import { http, createConfig } from 'wagmi'
import { injected } from 'wagmi/connectors'

// Flare Mainnet chain definition
const flare = {
  id: 14,
  name: 'Flare',
  nativeCurrency: { name: 'Flare', symbol: 'FLR', decimals: 18 },
  rpcUrls: {
    default: { http: ['https://flare-api.flare.network/ext/C/rpc'] },
  },
  blockExplorers: {
    default: { name: 'Flarescan', url: 'https://flarescan.com' },
  },
} as const

export const config = createConfig({
  chains: [flare],
  connectors: [
    injected(), // MetaMask, Rabby, etc.
  ],
  transports: {
    [flare.id]: http(),
  },
})

declare module 'wagmi' {
  interface Register {
    config: typeof config
  }
}
