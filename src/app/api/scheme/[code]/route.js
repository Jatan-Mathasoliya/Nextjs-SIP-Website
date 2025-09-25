// src/app/api/scheme/[code]/route.js
import { getCached, setCached } from "@/src/lib/cache";

const BASE_URL = "https://api.mfapi.in/mf";

// GET /api/scheme/:code
export async function GET(request, { params }) {
  const { code } = params; // scheme code from URL
  const cacheKey = `scheme_${code}`;
  const TTL = 12 * 60 * 60 * 1000; // 12 hours

  try {
    // 1. Check cache
    const cached = getCached(cacheKey);
    if (cached) {
  // Return in expected format for frontend
  return Response.json({ ok: true, data: { meta: cached.metadata, nav: cached.history } });
    }

    // 2. Fetch scheme details from MFAPI
    const res = await fetch(`${BASE_URL}/${code}`);
    if (!res.ok) {
      return Response.json(
        { ok: false, error: "Failed to fetch scheme details" },
        { status: res.status }
      );
    }

    const rawData = await res.json();

    // 3. Normalize response
    // Map to frontend-expected keys
    const metadata = {
      schemeCode: rawData.meta.scheme_code,
      schemeName: rawData.meta.scheme_name,
      amc: rawData.meta.fund_house,
      category: rawData.meta.scheme_category,
      type: rawData.meta.scheme_type,
      isin: rawData.meta.isin_growth,
      isinDivPayoutAndGrowth: rawData.meta.isin_payout_and_growth,
      isinDivReinvestment: rawData.meta.isin_div_reinvestment,
    };

    // NAV history: convert to {date, nav}
    const history = (rawData.data || []).map((item) => ({
      date: item.date, // already in DD-MM-YYYY
      nav: parseFloat(item.nav),
    }));

    const result = { metadata, history };

    // 4. Save in cache
    setCached(cacheKey, result, TTL);

    // 5. Return response
  // Return in expected format for frontend
  return Response.json({ ok: true, data: { meta: metadata, nav: history } });
  } catch (err) {
    console.error("Error in /api/scheme/[code]:", err);
    return Response.json(
      { ok: false, error: "Internal Server Error", message: err.message },
        { status: 500 }
    );
  }
}
