import { useGetMarketOverview, useGetTopGainers, useGetTopLosers, useGetNotifications, useGetAnnouncements, useGetTrendingCoins, getGetNotificationsQueryKey, useMarkAllNotificationsRead } from "@workspace/api-client-react";
import { AppLayout } from "@/components/layout";
import { useAuth } from "@/hooks/use-auth";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { TrendingUp, TrendingDown, Bell, Megaphone, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";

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

export default function DashboardPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { data: overview, isLoading: overviewLoading } = useGetMarketOverview();
  const { data: gainers, isLoading: gainersLoading } = useGetTopGainers({ limit: 5 });
  const { data: losers, isLoading: losersLoading } = useGetTopLosers({ limit: 5 });
  const { data: trending } = useGetTrendingCoins();
  const { data: notifications, isLoading: notifLoading } = useGetNotifications({ limit: 5 });
  const { data: announcements } = useGetAnnouncements();
  const markAllRead = useMarkAllNotificationsRead();

  const unreadNotifs = notifications?.filter((n) => !n.read) ?? [];
  const activeAnnouncements = announcements?.filter((a) => a.isActive) ?? [];

  function handleMarkAllRead() {
    markAllRead.mutate(undefined, {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetNotificationsQueryKey() }),
    });
  }

  return (
    <AppLayout>
      <div className="p-6 max-w-7xl mx-auto space-y-6">
        <div>
          <h1 className="text-xl font-bold" data-testid="text-dashboard-title">
            Good {new Date().getHours() < 12 ? "morning" : new Date().getHours() < 17 ? "afternoon" : "evening"},{" "}
            {user?.firstName}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">Here&apos;s what&apos;s happening in the markets today.</p>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {overviewLoading
            ? Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="border border-border rounded p-3 bg-card">
                  <Skeleton className="h-3 w-20 mb-2" />
                  <Skeleton className="h-5 w-16" />
                </div>
              ))
            : [
                { label: "Total Markets", value: overview?.totalMarkets?.toString() ?? "--" },
                {
                  label: "24h Volume",
                  value: overview ? "$" + parseFloat(overview.totalVolume24h).toLocaleString("en-US", { notation: "compact", maximumFractionDigits: 1 }) : "--",
                },
                {
                  label: "BTC Dominance",
                  value: overview ? parseFloat(overview.btcDominance).toFixed(1) + "%" : "--",
                },
                {
                  label: "Sentiment",
                  value: overview?.marketSentiment ?? "--",
                  valueClass: cn(
                    "capitalize",
                    overview?.marketSentiment === "bullish"
                      ? "text-emerald-400"
                      : overview?.marketSentiment === "bearish"
                      ? "text-red-400"
                      : "text-yellow-400"
                  ),
                },
              ].map(({ label, value, valueClass }) => (
                <div key={label} className="border border-border rounded p-3 bg-card" data-testid={`card-stat-${label.toLowerCase().replace(/\s+/g, "-")}`}>
                  <div className="text-xs text-muted-foreground mb-1">{label}</div>
                  <div className={cn("text-lg font-bold font-mono", valueClass)}>{value}</div>
                </div>
              ))}
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          <div className="border border-border rounded bg-card overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-border">
              <div className="flex items-center gap-2 text-sm font-medium">
                <TrendingUp size={14} className="text-emerald-400" />
                Top Gainers
              </div>
              <Link href="/market">
                <span className="text-xs text-muted-foreground hover:text-primary cursor-pointer flex items-center gap-1" data-testid="link-all-gainers">
                  All <ArrowRight size={11} />
                </span>
              </Link>
            </div>
            <div className="divide-y divide-border">
              {gainersLoading
                ? Array.from({ length: 5 }).map((_, i) => (
                    <div key={i} className="px-4 py-2.5 flex items-center justify-between">
                      <Skeleton className="h-3 w-16" />
                      <Skeleton className="h-3 w-12" />
                    </div>
                  ))
                : gainers?.map((t) => (
                    <Link key={t.symbol} href={`/market/${t.symbol}`}>
                      <div className="px-4 py-2.5 flex items-center justify-between hover:bg-accent/30 cursor-pointer transition-colors" data-testid={`row-gainer-${t.symbol}`}>
                        <div>
                          <span className="text-sm font-medium">{t.baseAsset}</span>
                          <span className="text-xs text-muted-foreground ml-1">/{t.quoteAsset}</span>
                        </div>
                        <div className="text-right">
                          <div className="font-mono text-xs">{formatPrice(t.lastPrice)}</div>
                          <PriceChange value={t.priceChangePercent} />
                        </div>
                      </div>
                    </Link>
                  ))}
            </div>
          </div>

          <div className="border border-border rounded bg-card overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-border">
              <div className="flex items-center gap-2 text-sm font-medium">
                <TrendingDown size={14} className="text-red-400" />
                Top Losers
              </div>
              <Link href="/market">
                <span className="text-xs text-muted-foreground hover:text-primary cursor-pointer flex items-center gap-1" data-testid="link-all-losers">
                  All <ArrowRight size={11} />
                </span>
              </Link>
            </div>
            <div className="divide-y divide-border">
              {losersLoading
                ? Array.from({ length: 5 }).map((_, i) => (
                    <div key={i} className="px-4 py-2.5 flex items-center justify-between">
                      <Skeleton className="h-3 w-16" />
                      <Skeleton className="h-3 w-12" />
                    </div>
                  ))
                : losers?.map((t) => (
                    <Link key={t.symbol} href={`/market/${t.symbol}`}>
                      <div className="px-4 py-2.5 flex items-center justify-between hover:bg-accent/30 cursor-pointer transition-colors" data-testid={`row-loser-${t.symbol}`}>
                        <div>
                          <span className="text-sm font-medium">{t.baseAsset}</span>
                          <span className="text-xs text-muted-foreground ml-1">/{t.quoteAsset}</span>
                        </div>
                        <div className="text-right">
                          <div className="font-mono text-xs">{formatPrice(t.lastPrice)}</div>
                          <PriceChange value={t.priceChangePercent} />
                        </div>
                      </div>
                    </Link>
                  ))}
            </div>
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          <div className="border border-border rounded bg-card overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-border">
              <div className="flex items-center gap-2 text-sm font-medium">
                <Bell size={14} className="text-primary" />
                Notifications
                {unreadNotifs.length > 0 && (
                  <Badge className="h-4 min-w-4 px-1 text-[10px] bg-primary text-primary-foreground">
                    {unreadNotifs.length}
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-2">
                {unreadNotifs.length > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-xs h-6 px-2"
                    onClick={handleMarkAllRead}
                    disabled={markAllRead.isPending}
                    data-testid="button-mark-all-read"
                  >
                    Mark all read
                  </Button>
                )}
                <Link href="/notifications">
                  <span className="text-xs text-muted-foreground hover:text-primary cursor-pointer flex items-center gap-1" data-testid="link-all-notifications">
                    All <ArrowRight size={11} />
                  </span>
                </Link>
              </div>
            </div>
            <div className="divide-y divide-border">
              {notifLoading ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="px-4 py-3">
                    <Skeleton className="h-3 w-24 mb-1" />
                    <Skeleton className="h-3 w-40" />
                  </div>
                ))
              ) : notifications && notifications.length > 0 ? (
                notifications.slice(0, 5).map((n) => (
                  <div key={n.id} className={cn("px-4 py-3", !n.read && "bg-primary/5")} data-testid={`row-notification-${n.id}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        {!n.read && <div className="w-1.5 h-1.5 rounded-full bg-primary flex-shrink-0 mt-0.5" />}
                        <span className="text-xs font-medium">{n.title}</span>
                      </div>
                      <span className="text-[10px] text-muted-foreground flex-shrink-0">
                        {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5 ml-3">{n.message}</p>
                  </div>
                ))
              ) : (
                <div className="px-4 py-8 text-center text-xs text-muted-foreground" data-testid="text-no-notifications">
                  No notifications yet
                </div>
              )}
            </div>
          </div>

          <div className="border border-border rounded bg-card overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-border">
              <div className="flex items-center gap-2 text-sm font-medium">
                <Megaphone size={14} className="text-yellow-400" />
                Announcements
              </div>
              <Link href="/announcements">
                <span className="text-xs text-muted-foreground hover:text-primary cursor-pointer flex items-center gap-1" data-testid="link-all-announcements">
                  All <ArrowRight size={11} />
                </span>
              </Link>
            </div>
            <div className="divide-y divide-border">
              {activeAnnouncements.length > 0 ? (
                activeAnnouncements.slice(0, 4).map((a) => (
                  <div key={a.id} className="px-4 py-3" data-testid={`row-announcement-${a.id}`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium">{a.title}</span>
                      <Badge variant="secondary" className="text-[10px] h-4 px-1.5">{a.type}</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{a.content}</p>
                  </div>
                ))
              ) : (
                <div className="px-4 py-8 text-center text-xs text-muted-foreground" data-testid="text-no-announcements">
                  No active announcements
                </div>
              )}
            </div>
          </div>
        </div>

        {trending && trending.length > 0 && (
          <div className="border border-border rounded bg-card overflow-hidden">
            <div className="px-4 py-3 border-b border-border text-sm font-medium">
              Trending
            </div>
            <div className="flex gap-0 overflow-x-auto divide-x divide-border">
              {trending.slice(0, 8).map((t) => (
                <Link key={t.symbol} href={`/market/${t.symbol}`}>
                  <div className="flex-shrink-0 px-5 py-3 hover:bg-accent/30 cursor-pointer transition-colors" data-testid={`card-trending-${t.symbol}`}>
                    <div className="text-sm font-medium">{t.baseAsset}</div>
                    <div className="font-mono text-xs text-muted-foreground">{formatPrice(t.lastPrice)}</div>
                    <PriceChange value={t.priceChangePercent} />
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
