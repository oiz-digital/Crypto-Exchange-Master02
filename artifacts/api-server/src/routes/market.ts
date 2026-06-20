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
}

interface MarketTicker {
  symbol: string;
  baseAsset: string;
  quoteAsset: string;
  price: number;
  priceChange: number;
  priceChangePercent: number;
  high24h: number;
  low24h: number;
  volume24h: number;
  quoteVolume24h: number;
}

let tickerCache: MarketTicker[] = [];
let cacheTime = 0;
const CACHE_TTL = 30000;

async function fetchBinanceTickers(): Promise<MarketTicker[]> {
  if (Date.now() - cacheTime < CACHE_TTL && tickerCache.length > 0) {
    return tickerCache;
  }
  const resp = await fetch("https://api.binance.com/api/v3/ticker/24hr");
  if (!resp.ok) throw new Error("Binance API error");
  const data = (await resp.json()) as BinanceTicker[];
  const usdt = data
    .filter((t) => t.symbol.endsWith("USDT") && !t.symbol.includes("DOWN") && !t.symbol.includes("UP") && !t.symbol.includes("BEAR") && !t.symbol.includes("BULL"))
    .map((t) => {
      const base = t.symbol.replace("USDT", "");
      return {
        symbol: t.symbol,
        baseAsset: base,
        quoteAsset: "USDT",
        price: parseFloat(t.lastPrice),
        priceChange: parseFloat(t.priceChange),
        priceChangePercent: parseFloat(t.priceChangePercent),
        high24h: parseFloat(t.highPrice),
        low24h: parseFloat(t.lowPrice),
        volume24h: parseFloat(t.volume),
        quoteVolume24h: parseFloat(t.quoteVolume),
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
    const gainers = [...tickers].sort((a, b) => b.priceChangePercent - a.priceChangePercent).slice(0, limit);
    res.json(gainers);
  } catch {
    res.status(500).json({ error: "Failed to fetch market data" });
  }
});

router.get("/v1/market/losers", async (req: Request, res: Response) => {
  try {
    const tickers = await fetchBinanceTickers();
    const limit = parseInt(String(req.query.limit ?? "10"));
    const losers = [...tickers].sort((a, b) => a.priceChangePercent - b.priceChangePercent).slice(0, limit);
    res.json(losers);
  } catch {
    res.status(500).json({ error: "Failed to fetch market data" });
  }
});

router.get("/v1/market/trending", async (req: Request, res: Response) => {
  try {
    const tickers = await fetchBinanceTickers();
    const trending = [...tickers].sort((a, b) => b.quoteVolume24h - a.quoteVolume24h).slice(0, 10);
    res.json(trending);
  } catch {
    res.status(500).json({ error: "Failed to fetch market data" });
  }
});

router.get("/v1/market/ticker/:symbol", async (req: Request, res: Response) => {
  try {
    const tickers = await fetchBinanceTickers();
    const symbol = (req.params.symbol as string).toUpperCase();
    const ticker = tickers.find((t) => t.symbol === symbol || t.baseAsset === symbol);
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
    const totalMarketCap = tickers.reduce((s, t) => s + t.price * t.volume24h, 0);
    const totalVolume24h = tickers.reduce((s, t) => s + t.quoteVolume24h, 0);
    const gainers = tickers.filter((t) => t.priceChangePercent > 0).length;
    const losers = tickers.filter((t) => t.priceChangePercent < 0).length;
    const btc = tickers.find((t) => t.symbol === "BTCUSDT");
    const eth = tickers.find((t) => t.symbol === "ETHUSDT");
    res.json({
      totalMarketCap,
      totalVolume24h,
      gainersCount: gainers,
      losersCount: losers,
      btcPrice: btc?.price ?? 0,
      ethPrice: eth?.price ?? 0,
      btcChange: btc?.priceChangePercent ?? 0,
      ethChange: eth?.priceChangePercent ?? 0,
      totalCoins: tickers.length,
    });
  } catch {
    res.status(500).json({ error: "Failed to fetch market overview" });
  }
});

export default router;
