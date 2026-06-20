import { Router } from "express";
import type { Request, Response } from "express";

const router = Router();

interface BinanceTicker {
  symbol: string;
  lastPrice: string;
  priceChangePercent: string;
  priceChange: string;
  highPrice: string;
  lowPrice: string;
  volume: string;
  quoteVolume: string;
  openPrice: string;
  count?: number;
}

interface NormalizedTicker {
  symbol: string;
  baseAsset: string;
  quoteAsset: string;
  lastPrice: string;
  priceChange: string;
  priceChangePercent: string;
  highPrice: string;
  lowPrice: string;
  volume: string;
  quoteVolume: string;
  openPrice: string;
  count: number;
}

let tickerCache: NormalizedTicker[] = [];
let cacheTime = 0;
const CACHE_TTL = 30000;

async function fetchBinanceTickers(): Promise<NormalizedTicker[]> {
  if (Date.now() - cacheTime < CACHE_TTL && tickerCache.length > 0) {
    return tickerCache;
  }
  const resp = await fetch("https://api.binance.com/api/v3/ticker/24hr");
  if (!resp.ok) throw new Error("Binance API error");
  const data = (await resp.json()) as BinanceTicker[];
  const usdt = data
    .filter(
      (t) =>
        t.symbol.endsWith("USDT") &&
        !t.symbol.includes("DOWN") &&
        !t.symbol.includes("UP") &&
        !t.symbol.includes("BEAR") &&
        !t.symbol.includes("BULL")
    )
    .map((t) => {
      const base = t.symbol.replace("USDT", "");
      return {
        symbol: t.symbol,
        baseAsset: base,
        quoteAsset: "USDT",
        lastPrice: t.lastPrice,
        priceChange: t.priceChange,
        priceChangePercent: t.priceChangePercent,
        highPrice: t.highPrice,
        lowPrice: t.lowPrice,
        volume: t.volume,
        quoteVolume: t.quoteVolume,
        openPrice: t.openPrice,
        count: t.count ?? 0,
      };
    });
  tickerCache = usdt;
  cacheTime = Date.now();
  return usdt;
}

router.get("/v1/market/tickers", async (req: Request, res: Response) => {
  try {
    const tickers = await fetchBinanceTickers();
    const limit = parseInt(String(req.query.limit ?? "100"));
    res.json(tickers.slice(0, limit));
  } catch {
    res.status(500).json({ error: "Failed to fetch market data" });
  }
});

router.get("/v1/market/gainers", async (req: Request, res: Response) => {
  try {
    const tickers = await fetchBinanceTickers();
    const limit = parseInt(String(req.query.limit ?? "10"));
    const gainers = [...tickers]
      .sort((a, b) => parseFloat(b.priceChangePercent) - parseFloat(a.priceChangePercent))
      .slice(0, limit);
    res.json(gainers);
  } catch {
    res.status(500).json({ error: "Failed to fetch market data" });
  }
});

router.get("/v1/market/losers", async (req: Request, res: Response) => {
  try {
    const tickers = await fetchBinanceTickers();
    const limit = parseInt(String(req.query.limit ?? "10"));
    const losers = [...tickers]
      .sort((a, b) => parseFloat(a.priceChangePercent) - parseFloat(b.priceChangePercent))
      .slice(0, limit);
    res.json(losers);
  } catch {
    res.status(500).json({ error: "Failed to fetch market data" });
  }
});

router.get("/v1/market/trending", async (req: Request, res: Response) => {
  try {
    const tickers = await fetchBinanceTickers();
    const trending = [...tickers]
      .sort((a, b) => parseFloat(b.quoteVolume) - parseFloat(a.quoteVolume))
      .slice(0, 10);
    res.json(trending);
  } catch {
    res.status(500).json({ error: "Failed to fetch market data" });
  }
});

router.get("/v1/market/ticker/:symbol", async (req: Request, res: Response) => {
  try {
    const tickers = await fetchBinanceTickers();
    const symbol = (req.params.symbol as string).toUpperCase();
    const ticker = tickers.find((t) => t.symbol === symbol || t.symbol === symbol + "USDT" || t.baseAsset === symbol);
    if (!ticker) {
      res.status(404).json({ error: "Ticker not found" });
      return;
    }
    res.json(ticker);
  } catch {
    res.status(500).json({ error: "Failed to fetch market data" });
  }
});

router.get("/v1/market/overview", async (req: Request, res: Response) => {
  try {
    const tickers = await fetchBinanceTickers();
    const totalVolume24h = tickers.reduce((s, t) => s + parseFloat(t.quoteVolume), 0);

    const btc = tickers.find((t) => t.symbol === "BTCUSDT");
    const btcVol = btc ? parseFloat(btc.quoteVolume) : 0;
    const btcDominance = totalVolume24h > 0 ? ((btcVol / totalVolume24h) * 100).toFixed(2) : "0";

    const gainersCount = tickers.filter((t) => parseFloat(t.priceChangePercent) > 0).length;
    const losersCount = tickers.filter((t) => parseFloat(t.priceChangePercent) < 0).length;

    let marketSentiment: "bullish" | "bearish" | "neutral";
    const ratio = gainersCount / (gainersCount + losersCount);
    if (ratio > 0.55) marketSentiment = "bullish";
    else if (ratio < 0.45) marketSentiment = "bearish";
    else marketSentiment = "neutral";

    const topGainers = [...tickers]
      .sort((a, b) => parseFloat(b.priceChangePercent) - parseFloat(a.priceChangePercent))
      .slice(0, 5);
    const topLosers = [...tickers]
      .sort((a, b) => parseFloat(a.priceChangePercent) - parseFloat(b.priceChangePercent))
      .slice(0, 5);

    res.json({
      totalMarkets: tickers.length,
      totalVolume24h: totalVolume24h.toFixed(2),
      btcDominance,
      marketSentiment,
      topGainers,
      topLosers,
    });
  } catch {
    res.status(500).json({ error: "Failed to fetch market overview" });
  }
});

export default router;
