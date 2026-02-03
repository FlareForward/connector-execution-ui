import { useAccount, useConnect, useDisconnect, useSendTransaction, useWaitForTransactionReceipt } from 'wagmi'
import { useState, useEffect } from 'react'
import { encodeFunctionData, type Address, type Hex } from 'viem'

// ==================== CONSTANTS ====================

const CHAIN_ID = 14 // Flare Mainnet

// Apex addresses
const APEX_VAULT_FACTORY = '0x2c418dfF2B886dd5c06083F891962764b17FCb49' as Address

// Kinetic kToken addresses
const KINETIC_MARKETS = {
  kUSDCe: '0xDEeBaBe05BDA7e8C1740873abF715f16164C29B8' as Address,
  kUSDT0: '0x76809aBd690B77488Ffb5277e0a8300a7e77B779' as Address,
}

// Underlying tokens (for approval and vault creation)
const UNDERLYING_TOKENS = {
  'USDC.e': '0xFbDa5F676cB37624f28265A144A48B0d6e87d3b6' as Address,
  'USDT0': '0x0B38e83B86d491735fEaa0a791F65c2B99535396' as Address,
}

// ==================== ABIs ====================

const VAULT_FACTORY_ABI = [
  {
    name: 'createVault',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [{ name: 'token', type: 'address' }],
    outputs: [{ name: 'vault', type: 'address' }],
  },
] as const

const PERSONAL_VAULT_ABI = [
  {
    name: 'deposit',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [{ name: 'amount', type: 'uint256' }],
    outputs: [],
  },
] as const

const KTOKEN_ABI = [
  {
    name: 'mint',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [{ name: 'mintAmount', type: 'uint256' }],
    outputs: [{ name: '', type: 'uint256' }],
  },
  {
    name: 'redeem',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [{ name: 'redeemTokens', type: 'uint256' }],
    outputs: [{ name: '', type: 'uint256' }],
  },
] as const

const ERC20_ABI = [
  {
    name: 'approve',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'spender', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
    outputs: [{ name: '', type: 'bool' }],
  },
] as const

// ==================== buildTx Functions ====================
// Mirrors SDK logic - pure, deterministic

function buildApexCreateVaultTx(token: Address): { to: Address; data: Hex; value: bigint } {
  return {
    to: APEX_VAULT_FACTORY,
    data: encodeFunctionData({
      abi: VAULT_FACTORY_ABI,
      functionName: 'createVault',
      args: [token],
    }),
    value: 0n,
  }
}

function buildApexDepositTx(vaultAddress: Address, amount: bigint): { to: Address; data: Hex; value: bigint } {
  return {
    to: vaultAddress,
    data: encodeFunctionData({
      abi: PERSONAL_VAULT_ABI,
      functionName: 'deposit',
      args: [amount],
    }),
    value: 0n,
  }
}

function buildKineticDepositTx(market: keyof typeof KINETIC_MARKETS, amount: bigint): { to: Address; data: Hex; value: bigint } {
  return {
    to: KINETIC_MARKETS[market],
    data: encodeFunctionData({
      abi: KTOKEN_ABI,
      functionName: 'mint',
      args: [amount],
    }),
    value: 0n,
  }
}

function buildKineticWithdrawTx(market: keyof typeof KINETIC_MARKETS, amount: bigint): { to: Address; data: Hex; value: bigint } {
  return {
    to: KINETIC_MARKETS[market],
    data: encodeFunctionData({
      abi: KTOKEN_ABI,
      functionName: 'redeem',
      args: [amount],
    }),
    value: 0n,
  }
}

function buildApproveTx(token: Address, spender: Address, amount: bigint): { to: Address; data: Hex; value: bigint } {
  return {
    to: token,
    data: encodeFunctionData({
      abi: ERC20_ABI,
      functionName: 'approve',
      args: [spender, amount],
    }),
    value: 0n,
  }
}

// ==================== COMPONENTS ====================

function ConnectWallet() {
  const { connectors, connect, isPending } = useConnect()

  return (
    <div className="card">
      <h2>Connect Wallet</h2>
      <div>
        {connectors.map((connector) => (
          <button
            key={connector.uid}
            onClick={() => connect({ connector })}
            disabled={isPending}
          >
            {connector.name}
          </button>
        ))}
      </div>
    </div>
  )
}

function WalletInfo() {
  const { address, chain } = useAccount()
  const { disconnect } = useDisconnect()

  return (
    <div className="card">
      <h2>Connected Wallet</h2>
      <p className="address">{address}</p>
      <p>Chain: {chain?.name ?? 'Unknown'} (ID: {chain?.id})</p>
      {chain?.id !== CHAIN_ID && (
        <p style={{ color: '#ef4444' }}>Please switch to Flare Mainnet (chainId: 14)</p>
      )}
      <button onClick={() => disconnect()}>Disconnect</button>
    </div>
  )
}

interface TxResult {
  status: 'idle' | 'pending' | 'confirming' | 'success' | 'error'
  hash?: string
  error?: string
}

function ExecutionPanel() {
  const { sendTransactionAsync } = useSendTransaction()
  const [txResult, setTxResult] = useState<TxResult>({ status: 'idle' })
  const [lastTxHash, setLastTxHash] = useState<`0x${string}` | undefined>()

  // Form state
  const [vaultToken, setVaultToken] = useState<keyof typeof UNDERLYING_TOKENS>('USDC.e')
  const [vaultAddress, setVaultAddress] = useState('')
  const [depositAmount, setDepositAmount] = useState('1000000') // 1 USDC
  const [kineticMarket, setKineticMarket] = useState<keyof typeof KINETIC_MARKETS>('kUSDCe')
  const [kineticAmount, setKineticAmount] = useState('1000000')

  const { isLoading: isConfirming, isSuccess: isConfirmed } = useWaitForTransactionReceipt({
    hash: lastTxHash,
  })

  useEffect(() => {
    if (isConfirming && txResult.status === 'pending') {
      setTxResult(prev => ({ ...prev, status: 'confirming' }))
    }
    if (isConfirmed && txResult.status === 'confirming') {
      setTxResult(prev => ({ ...prev, status: 'success' }))
    }
  }, [isConfirming, isConfirmed, txResult.status])

  async function execute(name: string, buildFn: () => { to: Address; data: Hex; value: bigint }) {
    setTxResult({ status: 'pending' })
    try {
      const tx = buildFn()
      console.log(`[${name}] Built tx:`, tx)

      const hash = await sendTransactionAsync({
        to: tx.to,
        data: tx.data,
        value: tx.value,
      })

      console.log(`[${name}] Submitted:`, hash)
      setLastTxHash(hash)
      setTxResult({ status: 'pending', hash })
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      console.error(`[${name}] Error:`, err)
      setTxResult({ status: 'error', error: message })
    }
  }

  return (
    <>
      {/* Apex Section */}
      <div className="card">
        <h2>Apex Protocol (Direct Mode)</h2>

        <div style={{ marginBottom: '1rem' }}>
          <label>Token for Vault:</label>
          <select
            value={vaultToken}
            onChange={(e) => setVaultToken(e.target.value as keyof typeof UNDERLYING_TOKENS)}
            style={{ background: '#222', color: '#fff', border: '1px solid #333', padding: '0.5rem', borderRadius: '4px', marginLeft: '0.5rem' }}
          >
            <option value="USDC.e">USDC.e</option>
            <option value="USDT0">USDT0</option>
          </select>
          <button onClick={() => execute('apex.createVault', () => buildApexCreateVaultTx(UNDERLYING_TOKENS[vaultToken]))}>
            Create Vault
          </button>
        </div>

        <div>
          <label>Vault Address:</label>
          <input
            type="text"
            placeholder="0x..."
            value={vaultAddress}
            onChange={(e) => setVaultAddress(e.target.value)}
          />
          <label>Amount (wei):</label>
          <input
            type="text"
            placeholder="1000000"
            value={depositAmount}
            onChange={(e) => setDepositAmount(e.target.value)}
          />
          <button
            onClick={() => execute('apex.approve', () => buildApproveTx(UNDERLYING_TOKENS[vaultToken], vaultAddress as Address, BigInt(depositAmount)))}
            disabled={!vaultAddress}
          >
            Approve
          </button>
          <button
            onClick={() => execute('apex.deposit', () => buildApexDepositTx(vaultAddress as Address, BigInt(depositAmount)))}
            disabled={!vaultAddress}
          >
            Deposit
          </button>
        </div>
      </div>

      {/* Kinetic Section */}
      <div className="card">
        <h2>Kinetic Protocol</h2>

        <div style={{ marginBottom: '1rem' }}>
          <label>Market:</label>
          <select
            value={kineticMarket}
            onChange={(e) => setKineticMarket(e.target.value as keyof typeof KINETIC_MARKETS)}
            style={{ background: '#222', color: '#fff', border: '1px solid #333', padding: '0.5rem', borderRadius: '4px', marginLeft: '0.5rem' }}
          >
            <option value="kUSDCe">kUSDCe (USDC.e)</option>
            <option value="kUSDT0">kUSDT0 (USDT0)</option>
          </select>
        </div>

        <div style={{ marginBottom: '1rem' }}>
          <label>Amount (wei):</label>
          <input
            type="text"
            placeholder="1000000"
            value={kineticAmount}
            onChange={(e) => setKineticAmount(e.target.value)}
          />
        </div>

        <div>
          <button onClick={() => {
            const underlying = kineticMarket === 'kUSDCe' ? UNDERLYING_TOKENS['USDC.e'] : UNDERLYING_TOKENS['USDT0']
            execute('kinetic.approve', () => buildApproveTx(underlying, KINETIC_MARKETS[kineticMarket], BigInt(kineticAmount)))
          }}>
            Approve Underlying
          </button>
          <button onClick={() => execute('kinetic.deposit', () => buildKineticDepositTx(kineticMarket, BigInt(kineticAmount)))}>
            Deposit (Router Mode OK)
          </button>
          <button onClick={() => execute('kinetic.withdraw', () => buildKineticWithdrawTx(kineticMarket, BigInt(kineticAmount)))}>
            Withdraw (Direct Only)
          </button>
        </div>
      </div>

      {/* Status */}
      <div className="card">
        <h2>Transaction Status</h2>
        <div className={`status ${txResult.status === 'success' ? 'success' : txResult.status === 'error' ? 'error' : 'pending'}`}>
          <p>Status: {txResult.status}</p>
          {txResult.hash && (
            <p>
              Hash: <a href={`https://flarescan.com/tx/${txResult.hash}`} target="_blank" rel="noopener noreferrer" style={{ color: '#60a5fa' }}>
                {txResult.hash}
              </a>
            </p>
          )}
          {txResult.error && <p style={{ color: '#ef4444' }}>Error: {txResult.error}</p>}
        </div>
      </div>
    </>
  )
}

export function App() {
  const { isConnected } = useAccount()

  return (
    <div className="container">
      <h1>Connector Execution UI</h1>
      <p style={{ marginBottom: '1rem', color: '#888' }}>
        Minimal UI for Checklist-6: Basic Execution (Flare Mainnet)
      </p>

      {!isConnected ? <ConnectWallet /> : (
        <>
          <WalletInfo />
          <ExecutionPanel />
        </>
      )}

      <div className="card" style={{ marginTop: '2rem', fontSize: '0.75rem', color: '#666' }}>
        <h2>Mode Enforcement Rules</h2>
        <ul style={{ marginLeft: '1rem', lineHeight: '1.6' }}>
          <li><strong>Apex:</strong> DIRECT mode only (no router)</li>
          <li><strong>Kinetic Deposit:</strong> CAN use router (fee discount)</li>
          <li><strong>Kinetic Withdraw:</strong> DIRECT mode only (receiver semantics)</li>
        </ul>
      </div>
    </div>
  )
}
