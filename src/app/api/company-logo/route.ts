import { NextRequest, NextResponse } from "next/server";

const domainCache = new Map<string, string | null>();

function cleanCompanyQuery(raw: string, category?: string): string {
  const base = raw.replace(/[.,/#!$%^&*;:{}=\-_`~()]/g, " ");
  if (category === "Mutual Funds") {
    return base
      .replace(
        /\b(direct|regular|plan|option|growth|idcw|dividend|payout|reinvestment|nifty|sensex|50|100|150|250|500|index|flexi|cap|mid|midcap|small|smallcap|large|largecap|elss|bluechip|focused|contra|balanced|advantage|hybrid|debt|liquid|overnight|opportunities|digital|india|fund|scheme|mutual|amc)\b/gi,
        ""
      )
      .replace(/\s+/g, " ")
      .trim();
  }
  return base
    .replace(
      /\b(limited|ltd|corporation|corp|incorporated|inc|holdings|company|co|group|plc|pvt|private|l)\b/gi,
      ""
    )
    .replace(/\s+/g, " ")
    .trim();
}

async function queryClearbitDomain(query: string, preferIndian = false): Promise<string | null> {
  if (!query || query.length < 2) return null;
  try {
    const res = await fetch(
      `https://autocomplete.clearbit.com/v1/companies/suggest?query=${encodeURIComponent(query)}`,
      { next: { revalidate: 86400 } }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as Array<{ domain?: string; name?: string; logo?: string | null }>;
    if (!Array.isArray(data) || data.length === 0) return null;
    const valid = data.filter((item) => Boolean(item?.domain));
    if (valid.length === 0) return null;
    const qLower = query.toLowerCase().trim();
    const exactMatch = valid.find(
      (item) => item?.name && item.name.toLowerCase().trim() === qLower
    );
    if (exactMatch?.domain && (!preferIndian || /(\.in|\.co\.in|\.sbi)$/i.test(exactMatch.domain))) {
      return exactMatch.domain.toLowerCase();
    }
    if (preferIndian) {
      const indianMatch = valid.find(
        (item) => item?.domain && /(\.in|\.co\.in|\.sbi)$/i.test(item.domain)
      );
      if (indianMatch?.domain) return indianMatch.domain.toLowerCase();
    }
    if (exactMatch?.domain) return exactMatch.domain.toLowerCase();
    return valid[0]?.domain ? valid[0].domain.toLowerCase() : null;
  } catch {
    return null;
  }
}

async function queryWikipediaBrandDomain(query: string, preferIndian = false): Promise<string | null> {
  if (!query || query.length < 2) return null;
  try {
    const res = await fetch(
      `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
        query
      )}&srlimit=1&format=json&origin=*`,
      { headers: { "User-Agent": "MyWealth/1.0" } }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const title = String(data?.query?.search?.[0]?.title || "").trim();
    if (!title || title.toLowerCase() === query.toLowerCase()) return null;
    return await queryClearbitDomain(title, preferIndian);
  } catch {
    return null;
  }
}

async function queryYahooWebsiteDomain(query: string): Promise<string | null> {
  if (!query || query.length < 2) return null;
  try {
    const searchRes = await fetch(
      `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(query)}&quotesCount=3&newsCount=0`,
      { headers: { "User-Agent": "Mozilla/5.0" } }
    );
    if (!searchRes.ok) return null;
    const searchData = await searchRes.json();
    const quote = searchData?.quotes?.[0];
    const symbol = quote?.symbol;
    if (!symbol) return null;

    const profileRes = await fetch(
      `https://query1.finance.yahoo.com/v10/finance/quoteSummary/${encodeURIComponent(symbol)}?modules=assetProfile`,
      { headers: { "User-Agent": "Mozilla/5.0" } }
    );
    if (profileRes.ok) {
      const profileData = await profileRes.json();
      const website = profileData?.quoteSummary?.result?.[0]?.assetProfile?.website;
      if (website && typeof website === "string") {
        const hostname = new URL(website).hostname.replace(/^www\./i, "").toLowerCase();
        if (hostname) return hostname;
      }
    }

    // Fallback: try Clearbit with Yahoo's shortname/longname (e.g. "PRISM LIFE (OYO)" -> "OYO")
    const altName = String(quote?.shortname || quote?.longname || "");
    const parenMatch = altName.match(/\(([^)]+)\)/);
    if (parenMatch?.[1]) {
      const fromParen = await queryClearbitDomain(parenMatch[1].trim(), true);
      if (fromParen) return fromParen;
    }
    const cleanedAlt = cleanCompanyQuery(altName);
    if (cleanedAlt) {
      return await queryClearbitDomain(cleanedAlt, true);
    }
    return null;
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const name = (searchParams.get("name") || "").trim();
  const ticker = (searchParams.get("ticker") || "").trim();
  const category = (searchParams.get("category") || "").trim();

  const cacheKey = `${name.toLowerCase()}|${ticker.toLowerCase()}|${category.toLowerCase()}`;
  if (!name && !ticker) {
    return NextResponse.json({ success: false, domain: null }, { status: 400 });
  }

  if (domainCache.has(cacheKey)) {
    const cached = domainCache.get(cacheKey) || null;
    return NextResponse.json({ success: Boolean(cached), domain: cached });
  }

  const preferIndian =
    category === "Indian Equities" || category === "Mutual Funds" || category === "FD / RD";
  const cleaned = cleanCompanyQuery(name, category);
  const words = cleaned.split(/\s+/).filter(Boolean);
  const firstWord = words[0] || "";
  const firstTwoWords = words.length >= 2 ? `${words[0]} ${words[1]}` : "";

  let resolved: string | null = null;
  if (category === "Mutual Funds") {
    resolved =
      (await queryClearbitDomain(`${cleaned} Mutual Fund`, true)) ||
      (await queryClearbitDomain(`${cleaned} Fund`, true)) ||
      (await queryClearbitDomain(`${cleaned} AMC`, true)) ||
      (firstWord
        ? (await queryClearbitDomain(`${firstWord} Mutual Fund`, true)) ||
          (await queryClearbitDomain(`${firstWord} Fund`, true))
        : null) ||
      (await queryWikipediaBrandDomain(`${cleaned} Mutual Fund`, true)) ||
      (await queryClearbitDomain(cleaned, true));
  } else {
    resolved =
      (await queryClearbitDomain(cleaned, preferIndian)) ||
      (firstTwoWords && firstTwoWords.toLowerCase() !== cleaned.toLowerCase()
        ? await queryClearbitDomain(firstTwoWords, preferIndian)
        : null) ||
      (await queryYahooWebsiteDomain(ticker || cleaned)) ||
      (await queryWikipediaBrandDomain(cleaned, preferIndian)) ||
      (firstWord && firstWord.toLowerCase() !== cleaned.toLowerCase()
        ? await queryClearbitDomain(firstWord, preferIndian)
        : null);
  }

  domainCache.set(cacheKey, resolved);

  return NextResponse.json(
    { success: Boolean(resolved), domain: resolved },
    {
      headers: {
        "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800",
      },
    }
  );
}
