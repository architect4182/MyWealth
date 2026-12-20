import { NextRequest, NextResponse } from "next/server";

const domainCache = new Map<string, string | null>();

function cleanCompanyQuery(raw: string): string {
  return raw
    .replace(/[.,/#!$%^&*;:{}=\-_`~()]/g, " ")
    .replace(
      /\b(limited|ltd|corporation|corp|incorporated|inc|holdings|company|co|group|plc|pvt|private|l)\b/gi,
      ""
    )
    .replace(/\s+/g, " ")
    .trim();
}

async function queryClearbitDomain(query: string): Promise<string | null> {
  if (!query || query.length < 2) return null;
  try {
    const res = await fetch(
      `https://autocomplete.clearbit.com/v1/companies/suggest?query=${encodeURIComponent(query)}`,
      { next: { revalidate: 86400 } }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as Array<{ domain?: string; name?: string }>;
    const first = Array.isArray(data) ? data[0] : null;
    return first?.domain ? first.domain.toLowerCase() : null;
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
      const fromParen = await queryClearbitDomain(parenMatch[1].trim());
      if (fromParen) return fromParen;
    }
    const cleanedAlt = cleanCompanyQuery(altName);
    if (cleanedAlt) {
      return await queryClearbitDomain(cleanedAlt);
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

  const cacheKey = `${name.toLowerCase()}|${ticker.toLowerCase()}`;
  if (!name && !ticker) {
    return NextResponse.json({ success: false, domain: null }, { status: 400 });
  }

  if (domainCache.has(cacheKey)) {
    const cached = domainCache.get(cacheKey) || null;
    return NextResponse.json({ success: Boolean(cached), domain: cached });
  }

  const cleaned = cleanCompanyQuery(name);
  const firstWord = cleaned.split(/\s+/)[0] || "";

  let resolved =
    (await queryClearbitDomain(cleaned)) ||
    (firstWord && firstWord.toLowerCase() !== cleaned.toLowerCase()
      ? await queryClearbitDomain(firstWord)
      : null) ||
    (await queryYahooWebsiteDomain(ticker || cleaned));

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
