import { useState } from "react";
import { useGetMarketTickers, useGetTopGainers, useGetTopLosers, useGetTrendingCoins, useGetMarketOverview } from "@workspace/api-client-react";
import { AppLayout } from "@/components/layout";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { useLocation } from "wouter";
import { TrendingUp, TrendingDown, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import type { MarketTicker } from "@workspace/api-client-react";

type Tab = "all" | "gainers" | "losers" | "trending";

function PriceChange({ value }: { value: string }) {
  const num = parseFloat(value);
  const positive = num >= 0;
  return (
    <span className={cn("font-mono text-xs font-medium", positive ? "text-emerald-400" : "text-red-400")}>
      {positive ? "+" : ""}{num.toFixed(2)}%
    </span>
  );
}

function formatPrice(price: string) {
  const num = parseFloat(price);
  if (num >= 1000) return num.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (num >= 1) return num.toFixed(4);
  return num.toFixed(6);
}

function TickerTable({ tickers, loading }: { tickers?: MarketTicker[]; loading: boolean }) {
  const [, navigate] = useLocation();
  return (
    <table className="w-full text-sm" data-testid="table-tickers">
      <thead>
        <tr className="border-b border-border bg-card/50">
          <th className="text-left px-4 py-2.5 text-xs text-muted-foreground font-medium">Pair</th>
          <th className="text-right px-4 py-2.5 text-xs text-muted-foreground font-medium">Price</th>
          <th className="text-right px-4 py-2.5 text-xs text-muted-foreground font-medium">24h Change</th>
          <th className="text-right px-4 py-2.5 text-xs text-muted-foreground font-medium hidden md:table-cell">High</th>
          <th className="text-right px-4 py-2.5 text-xs text-muted-foreground font-medium hidden md:table-cell">Low</th>
          <th className="text-right px-4 py-2.5 text-xs text-muted-foreground font-medium hidden lg:table-cell">Volume</th>
        </tr>
      </thead>
      <tbody>
        {loading
          ? Array.from({ length: 10 }).map((_, i) => (
              <tr key={i} className="border-b border-border">
                <td className="px-4 py-3"><Skeleton className="h-3 w-20" /></td>
                <td className="px-4 py-3 text-right"><Skeleton className="h-3 w-16 ml-auto" /></td>
                <td className="px-4 py-3 text-right"><Skeleton className="h-3 w-12 ml-auto" /></td>
                <td className="px-4 py-3 text-right hidden md:table-cell"><Skeleton className="h-3 w-14 ml-auto" /></td>
                <td className="px-4 py-3 text-right hidden md:table-cell"><Skeleton className="h-3 w-14 ml-auto" /></td>
                <td className="px-4 py-3 text-right hidden lg:table-cell"><Skeleton className="h-3 w-16 ml-auto" /></td>
              </tr>
            ))
          : tickers?.map((ticker) => {
              const num = parseFloat(ticker.priceChangePercent);
              const positive = num >= 0;
              return (
                <tr
                  key={ticker.symbol}
                  onClick={() => navigate(`/market/${ticker.symbol}`)}
                  className="border-b border-border last:border-0 hover:bg-accent/30 cursor-pointer transition-colors"
                  data-testid={`row-ticker-${ticker.symbol}`}
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      {positive ? (
                        <TrendingUp size={12} className="text-emerald-400 flex-shrink-0" />
                      ) : (
                        <TrendingDown size={12} className="text-red-400 flex-shrink-0" />
                      )}
                      <span className="font-medium">{ticker.baseAsset}</span>
                      <span className="text-muted-foreground text-xs">/{ticker.quoteAsset}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs">{formatPrice(ticker.lastPrice)}</td>
                  <td className="px-4 py-3 text-right"><PriceChange value={ticker.priceChangePercent} /></td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-muted-foreground hidden md:table-cell">{formatPrice(ticker.highPrice)}</td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-muted-foreground hidden md:table-cell">{formatPrice(ticker.lowPrice)}</td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-muted-foreground hidden lg:table-cell">
                    ${parseFloat(ticker.quoteVolume).toLocaleString("en-US", { notation: "compact", maximumFractionDigits: 1 })}
                  </td>
                </tr>
              );
            })}
      </tbody>
    </table>
  );
}

export default function MarketPage() {
  const [tab, setTab] = useState<Tab>("all");
  const [search, setSearch] = useState("");

  const { data: allTickers, isLoading: allLoading } = useGetMarketTickers();
  const { data: gainers, isLoading: gainersLoading } = useGetTopGainers();
  const { data: losers, isLoading: losersLoading } = useGetTopLosers();
  const { data: trending, isLoading: trendingLoading } = useGetTrendingCoins();
  const { data: overview } = useGetMarketOverview();

  const filtered = (tickers?: MarketTicker[]) => {
    if (!search) return tickers;
    const q = search.toUpperCase();
    return tickers?.filter((t) => t.symbol.includes(q) || t.baseAsset.includes(q) || t.quoteAsset.includes(q));
  };

  const currentData = tab === "all" ? filtered(allTickers) : tab === "gainers" ? gainers : tab === "losers" ? losers : trending;
  const currentLoading = tab === "all" ? allLoading : tab === "gainers" ? gainersLoading : tab === "losers" ? losersLoading : trendingLoading;

  const TABS: { id: Tab; label: string }[] = [
    { id: "all", label: "All" },
    { id: "gainers", label: "Gainers" },
    { id: "losers", label: "Losers" },
    { id: "trending", label: "Trending" },
  ];

  return (
    <AppLayout>
      <div className="p-6 max-w-7xl mx-auto space-y-5">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-xl font-bold" data-testid="text-market-title">Markets</h1>
            {overview && (
              <p className="text-xs text-muted-foreground mt-0.5">
                {overview.totalMarkets} pairs &middot; 24h Vol: ${parseFloat(overview.totalVolume24h).toLocaleString("en-US", { notation: "compact", maximumFractionDigits: 1 })} &middot; BTC Dom: {parseFloat(overview.btcDominance).toFixed(1)}%
              </p>
            )}
          </div>
          <div className="relative w-56">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search pairs..."
              className="pl-8 h-8 text-xs"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              data-testid="input-search"
            />
          </div>
        </div>

        <div className="flex gap-0 border-b border-border">
          {TABS.map(({ id, label }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={cn(
                "px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors",
                tab === id
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              )}
              data-testid={`tab-${id}`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="border border-border rounded overflow-hidden">
          <TickerTable tickers={currentData} loading={currentLoading} />
          {!currentLoading && currentData?.length === 0 && (
            <div className="py-12 text-center text-sm text-muted-foreground" data-testid="text-no-results">
              No markets found
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
