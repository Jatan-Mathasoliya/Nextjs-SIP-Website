// src/app/api/mf/route.js
import { getCached, setCached } from "@/src/lib/cache";

const MF_ALL_URL = "https://api.mfapi.in/mf";
const CACHE_KEY = "mf_all_schemes";
    
// GET handler (Next.js App Router style)
export async function GET() {
  try {
    // 1. Check cache
    const cached = getCached(CACHE_KEY);
    if (cached) {
      return Response.json({
        ok: true,
        source: "cache",
        count: cached.length,
        data: cached,
      });
    }

    // 2. Fetch from upstream
    const res = await fetch(MF_ALL_URL);
    if (!res.ok) {
      return Response.json(
        { ok: false, error: "Failed to fetch MFAPI.in" },
        { status: res.status }
      );
    }

    const data = await res.json();

    // 3. Store in cache (12 hours)
    setCached(CACHE_KEY, data);

    return Response.json({
      ok: true,
      source: "upstream",
      count: data.length,
      data,
    });
  } catch (err) {
    console.error("Error in /api/mf:", err);
    return Response.json(
      { ok: false, error: "Internal Server Error", message: err.message },
      { status: 500 }
    );
  }
}
