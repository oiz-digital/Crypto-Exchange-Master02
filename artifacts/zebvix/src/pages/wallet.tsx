import { AppLayout } from "@/components/layout";
import { useAuth } from "@/hooks/use-auth";
import { Wallet, ArrowDownToLine, ArrowUpFromLine, ArrowLeftRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const DEMO_WALLETS = [
  { symbol: "BTC", name: "Bitcoin", balance: "0.25000000", lockedBalance: "0.00000000" },
  { symbol: "ETH", name: "Ethereum", balance: "3.12500000", lockedBalance: "0.00000000" },
  { symbol: "USDT", name: "Tether", balance: "1250.00000000", lockedBalance: "50.00000000" },
  { symbol: "BNB", name: "BNB", balance: "12.50000000", lockedBalance: "0.00000000" },
  { symbol: "SOL", name: "Solana", balance: "45.00000000", lockedBalance: "0.00000000" },
];

export default function WalletPage() {
  const { user } = useAuth();

  return (
    <AppLayout>
      <div className="p-6 max-w-4xl mx-auto space-y-6">
        <div>
          <h1 className="text-xl font-bold" data-testid="text-wallet-title">Wallet</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Manage your crypto balances
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3">
          {[
            { icon: ArrowDownToLine, label: "Deposit", color: "text-emerald-400" },
            { icon: ArrowUpFromLine, label: "Withdraw", color: "text-red-400" },
            { icon: ArrowLeftRight, label: "Transfer", color: "text-primary" },
          ].map(({ icon: Icon, label, color }) => (
            <Button key={label} variant="outline" className="flex-col gap-1.5 h-16" data-testid={`button-${label.toLowerCase()}`}>
              <Icon size={16} className={color} />
              <span className="text-xs">{label}</span>
            </Button>
          ))}
        </div>

        <div className="border border-border rounded overflow-hidden bg-card">
          <div className="px-4 py-3 border-b border-border flex items-center gap-2">
            <Wallet size={14} className="text-primary" />
            <span className="text-sm font-medium">Balances</span>
            <Badge variant="secondary" className="text-[10px] h-4 px-1.5 ml-auto">
              Demo data
            </Badge>
          </div>
          <table className="w-full text-sm" data-testid="table-wallets">
            <thead>
              <tr className="border-b border-border bg-card/50">
                <th className="text-left px-4 py-2.5 text-xs text-muted-foreground font-medium">Asset</th>
                <th className="text-right px-4 py-2.5 text-xs text-muted-foreground font-medium">Available</th>
                <th className="text-right px-4 py-2.5 text-xs text-muted-foreground font-medium hidden md:table-cell">Locked</th>
                <th className="text-right px-4 py-2.5 text-xs text-muted-foreground font-medium">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {DEMO_WALLETS.map((w) => {
                const total = (parseFloat(w.balance) + parseFloat(w.lockedBalance)).toFixed(8);
                return (
                  <tr key={w.symbol} data-testid={`row-wallet-${w.symbol}`}>
                    <td className="px-4 py-3">
                      <div className="font-medium text-sm">{w.symbol}</div>
                      <div className="text-xs text-muted-foreground">{w.name}</div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs">{w.balance}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-muted-foreground hidden md:table-cell">{w.lockedBalance}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-medium">{total}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="border border-primary/20 bg-primary/5 rounded p-4 text-xs text-muted-foreground" data-testid="text-wallet-info">
          Wallet API endpoints are coming soon. Balances shown above are for demonstration purposes. Your actual seeded wallet data is stored in the database.
        </div>
      </div>
    </AppLayout>
  );
}
