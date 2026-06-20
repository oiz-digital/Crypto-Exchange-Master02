import { useRoute, Link } from "wouter";
import { useGetTicker, getGetTickerQueryKey } from "@workspace/api-client-react";
import { AppLayout } from "@/components/layout";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { ArrowLeft, TrendingUp, TrendingDown } from "lucide-react";
import { cn } from "@/lib/utils";

function Stat({ label, value, mono = true }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="border border-border rounded p-3 bg-card" data-testid={`stat-${label.toLowerCase().replace(/\s+/g, "-")}`}>
      <div className="text-xs text-muted-foreground mb-1">{label}</div>
      <div className={cn("text-sm font-semibold", mono && "font-mono")}>{value}</div>
    </div>
  );
}

function formatPrice(price: string) {
  const num = parseFloat(price);
  if (num >= 1000) return num.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (num >= 1) return num.toFixed(4);
  return num.toFixed(8);
}

function formatVolume(v: string) {
  return parseFloat(v).toLocaleString("en-US", { notation: "compact", maximumFractionDigits: 2 });
}

export default function MarketDetailPage() {
  const [, params] = useRoute("/market/:symbol");
  const symbol = params?.symbol ?? "";

  const { data: ticker, isLoading } = useGetTicker(symbol, {
    query: {
      enabled: !!symbol,
      queryKey: getGetTickerQueryKey(symbol),
      refetchInterval: 10000,
    },
  });

  const changeNum = parseFloat(ticker?.priceChangePercent ?? "0");
  const positive = changeNum >= 0;

  return (
    <AppLayout>
      <div className="p-6 max-w-4xl mx-auto space-y-6">
        <div className="flex items-center gap-3">
          <Link href="/market">
            <Button variant="ghost" size="icon" className="h-8 w-8" data-testid="button-back">
              <ArrowLeft size={16} />
            </Button>
          </Link>
          {isLoading ? (
            <Skeleton className="h-6 w-32" />
          ) : (
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold" data-testid="text-symbol">{ticker?.baseAsset ?? symbol}</h1>
              <span className="text-muted-foreground text-sm">/{ticker?.quoteAsset}</span>
              {positive ? (
                <TrendingUp size={16} className="text-emerald-400" />
              ) : (
                <TrendingDown size={16} className="text-red-400" />
              )}
            </div>
          )}
        </div>

        {isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-10 w-40" />
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-16 rounded" />
              ))}
            </div>
          </div>
        ) : ticker ? (
          <>
            <div>
              <div className="text-3xl font-bold font-mono" data-testid="text-price">
                {formatPrice(ticker.lastPrice)}
              </div>
              <div className="flex items-center gap-3 mt-1">
                <span className={cn("font-mono text-sm font-medium", positive ? "text-emerald-400" : "text-red-400")} data-testid="text-change">
                  {positive ? "+" : ""}{changeNum.toFixed(2)}%
                </span>
                <span className={cn("font-mono text-sm", positive ? "text-emerald-400" : "text-red-400")} data-testid="text-price-change">
                  {positive ? "+" : ""}{parseFloat(ticker.priceChange).toFixed(6)}
                </span>
                <span className="text-xs text-muted-foreground">24h change</span>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              <Stat label="24h High" value={formatPrice(ticker.highPrice)} />
              <Stat label="24h Low" value={formatPrice(ticker.lowPrice)} />
              <Stat label="Open Price" value={ticker.openPrice ? formatPrice(ticker.openPrice) : "--"} />
              <Stat label="Volume" value={formatVolume(ticker.volume) + " " + ticker.baseAsset} />
              <Stat label="Quote Volume" value={"$" + formatVolume(ticker.quoteVolume)} />
              {ticker.count != null && (
                <Stat label="Trades (24h)" value={ticker.count.toLocaleString()} mono={false} />
              )}
            </div>

            <div className="border border-border rounded p-4 bg-card/50">
              <div className="text-xs text-muted-foreground mb-2 font-medium uppercase tracking-wider">Trading Pair</div>
              <div className="font-mono text-sm" data-testid="text-trading-pair">
                {ticker.symbol}
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                Base: <span className="text-foreground">{ticker.baseAsset}</span> &nbsp;&middot;&nbsp;
                Quote: <span className="text-foreground">{ticker.quoteAsset}</span>
              </div>
            </div>
          </>
        ) : (
          <div className="py-16 text-center text-muted-foreground text-sm" data-testid="text-not-found">
            Ticker not found for symbol: {symbol}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
