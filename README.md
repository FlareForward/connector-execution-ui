# Connector Execution UI

Minimal wallet-connected execution UI for Checklist Item 6: Basic Execution.

## Purpose

This UI enables direct interaction with DeFi protocols on Flare Mainnet (chainId: 14) through wallet signing:

- **Apex Protocol**: Create vault, deposit tokens
- **Kinetic Protocol**: Deposit/withdraw to kToken markets

## Mode Enforcement

- `apex.createVault` - DIRECT mode (policy)
- `apex.deposit` - DIRECT mode (policy)
- `kinetic.deposit` - Can use router (fee discount available)
- `kinetic.withdraw` - DIRECT mode only (technical: receiver semantics)

## Development

```bash
npm install
npm run dev
```

## Production Build

```bash
npm run build
npm run start
```

## Environment Variables

- `PORT` - Server port (default: 3000)

## Deployment

Deployed via Railway GitHub integration. No CLI usage.
