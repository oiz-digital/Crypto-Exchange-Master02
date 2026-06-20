import { Link } from "wouter";
import { useGetMarketOverview, useGetMarketTickers, useGetAnnouncements } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Activity, TrendingUp, TrendingDown, ArrowRight, Shield, Zap, Globe } from "lucide-react";
import { cn } from "@/lib/utils";
import { getAccessToken } from "@/lib/auth";

function PriceChange({ value }: { value: string }) {
  const num = parseFloat(value);
  const positive = num >= 0;
  return (
    <span className={cn("text-xs font-mono font-medium", positive ? "text-emerald-400" : "text-red-400")}>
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

export default function LandingPage() {
  const isLoggedIn = !!getAccessToken();
  const { data: overview, isLoading: overviewLoading } = useGetMarketOverview();
  const { data: tickers, isLoading: tickersLoading } = useGetMarketTickers({ limit: 8 });
  const { data: announcements } = useGetAnnouncements();

  const activeAnnouncement = announcements?.find((a) => a.isActive);

  return (
    <div className="min-h-screen bg-background">
      {activeAnnouncement && (
        <div className="bg-primary/10 border-b border-primary/20 px-4 py-2 text-center text-xs text-primary" data-testid="banner-announcement">
          {activeAnnouncement.title}: {activeAnnouncement.content}
        </div>
      )}

      <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Activity size={20} className="text-primary" />
            <span className="text-base font-bold tracking-tight">ZEBVIX</span>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/market">
              <Button variant="ghost" size="sm" data-testid="link-market">Markets</Button>
            </Link>
            {isLoggedIn ? (
              <Link href="/dashboard">
                <Button size="sm" data-testid="link-dashboard">Dashboard</Button>
              </Link>
            ) : (
              <>
                <Link href="/login">
                  <Button variant="ghost" size="sm" data-testid="link-login">Sign in</Button>
                </Link>
                <Link href="/register">
                  <Button size="sm" data-testid="link-register">Get started</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <section className="max-w-6xl mx-auto px-4 py-16 md:py-24">
        <div className="max-w-2xl">
          <Badge variant="secondary" className="mb-4 text-primary border-primary/20 bg-primary/10">
            Live Market Data
          </Badge>
          <h1 className="text-4xl md:text-5xl font-bold text-foreground leading-tight mb-4" data-testid="text-hero-title">
            Professional crypto
            <br />
            <span className="text-primary">exchange platform</span>
          </h1>
          <p className="text-muted-foreground text-lg mb-8 leading-relaxed">
            Trade 196 pairs with live Binance data, institutional-grade security, and a terminal built for serious traders.
          </p>
          <div className="flex gap-3">
            <Link href="/register">
              <Button size="lg" className="gap-2" data-testid="button-get-started">
                Start trading <ArrowRight size={16} />
              </Button>
            </Link>
            <Link href="/market">
              <Button size="lg" variant="outline" data-testid="button-view-markets">
                View markets
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {!overviewLoading && overview && (
        <section className="border-y border-border bg-card/30">
          <div className="max-w-6xl mx-auto px-4 py-5 grid grid-cols-2 md:grid-cols-4 gap-4" data-testid="section-overview">
            <div>
              <div className="text-xs text-muted-foreground mb-1">Total Markets</div>
              <div className="text-xl font-bold font-mono">{overview.totalMarkets}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground mb-1">24h Volume</div>
              <div className="text-xl font-bold font-mono">${parseFloat(overview.totalVolume24h).toLocaleString("en-US", { notation: "compact", maximumFractionDigits: 1 })}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground mb-1">BTC Dominance</div>
              <div className="text-xl font-bold font-mono">{parseFloat(overview.btcDominance).toFixed(1)}%</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground mb-1">Sentiment</div>
              <div className={cn("text-xl font-bold capitalize", overview.marketSentiment === "bullish" ? "text-emerald-400" : overview.marketSentiment === "bearish" ? "text-red-400" : "text-yellow-400")}>
                {overview.marketSentiment}
              </div>
            </div>
          </div>
        </section>
      )}

      <section className="max-w-6xl mx-auto px-4 py-12">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Live markets</h2>
          <Link href="/market">
            <span className="text-xs text-primary hover:underline cursor-pointer flex items-center gap-1" data-testid="link-all-markets">
              View all <ArrowRight size={12} />
            </span>
          </Link>
        </div>
        <div className="border border-border rounded overflow-hidden">
          <table className="w-full text-sm" data-testid="table-market">
            <thead>
              <tr className="border-b border-border bg-card/50">
                <th className="text-left px-4 py-2.5 text-xs text-muted-foreground font-medium">Pair</th>
                <th className="text-right px-4 py-2.5 text-xs text-muted-foreground font-medium">Price</th>
                <th className="text-right px-4 py-2.5 text-xs text-muted-foreground font-medium">24h Change</th>
                <th className="text-right px-4 py-2.5 text-xs text-muted-foreground font-medium hidden md:table-cell">Volume</th>
              </tr>
            </thead>
            <tbody>
              {tickersLoading
                ? Array.from({ length: 6 }).map((_, i) => (
                    <tr key={i} className="border-b border-border last:border-0">
                      <td className="px-4 py-3"><Skeleton className="h-3 w-20" /></td>
                      <td className="px-4 py-3 text-right"><Skeleton className="h-3 w-16 ml-auto" /></td>
                      <td className="px-4 py-3 text-right"><Skeleton className="h-3 w-12 ml-auto" /></td>
                      <td className="px-4 py-3 text-right hidden md:table-cell"><Skeleton className="h-3 w-16 ml-auto" /></td>
                    </tr>
                  ))
                : tickers?.map((ticker) => {
                    const num = parseFloat(ticker.priceChangePercent);
                    const positive = num >= 0;
                    return (
                      <tr
                        key={ticker.symbol}
                        className="border-b border-border last:border-0 hover:bg-accent/40 transition-colors cursor-pointer"
                        data-testid={`row-market-${ticker.symbol}`}
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            {positive ? (
                              <TrendingUp size={12} className="text-emerald-400" />
                            ) : (
                              <TrendingDown size={12} className="text-red-400" />
                            )}
                            <span className="font-medium">{ticker.baseAsset}</span>
                            <span className="text-muted-foreground">/{ticker.quoteAsset}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs">{formatPrice(ticker.lastPrice)}</td>
                        <td className="px-4 py-3 text-right"><PriceChange value={ticker.priceChangePercent} /></td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-muted-foreground hidden md:table-cell">
                          ${parseFloat(ticker.quoteVolume).toLocaleString("en-US", { notation: "compact", maximumFractionDigits: 1 })}
                        </td>
                      </tr>
                    );
                  })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="border-t border-border bg-card/20">
        <div className="max-w-6xl mx-auto px-4 py-12 grid md:grid-cols-3 gap-8">
          {[
            { icon: Shield, title: "Secure by design", desc: "JWT auth with 1h access tokens and 30d refresh tokens. No data stored server-side." },
            { icon: Zap, title: "Live market data", desc: "Prices proxied from Binance with 30-second cache. 196 trading pairs, 100 coins." },
            { icon: Globe, title: "Full portfolio view", desc: "Track balances across all your wallets in one unified dashboard." },
          ].map(({ icon: Icon, title, desc }) => (
            <div key={title} className="space-y-2" data-testid={`card-feature-${title.replace(/\s+/g, "-").toLowerCase()}`}>
              <Icon size={18} className="text-primary" />
              <h3 className="font-semibold text-sm">{title}</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-border">
        <div className="max-w-6xl mx-auto px-4 py-6 flex items-center justify-between text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <Activity size={14} className="text-primary" />
            <span>ZEBVIX Exchange</span>
          </div>
          <span>&copy; {new Date().getFullYear()} All rights reserved</span>
        </div>
      </footer>
    </div>
  );
}
