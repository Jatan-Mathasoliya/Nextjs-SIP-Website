// src/app/api/scheme/[code]/returns/route.js
import { getCached, setCached } from "@/src/lib/cache";
const BASE_URL = "https://api.mfapi.in/mf";

function parseDate(str) {
  // input: "25-09-2025" → output: Date object
  const [dd, mm, yyyy] = str.split("-");
  return new Date(`${yyyy}-${mm}-${dd}`);
}

function formatDate(date) {
  // output in YYYY-MM-DD
  return date.toISOString().split("T")[0];
}

// helper to calculate returns
function calculateReturns(history, fromDate, toDate) {
  // history is [{date, nav}] with date in DD-MM-YYYY
  const sorted = history
    .map((h) => ({ ...h, jsDate: parseDate(h.date) }))
    .sort((a, b) => a.jsDate - b.jsDate);

  // pick start NAV = nearest on/after fromDate
  const start = sorted.find((h) => h.jsDate >= fromDate);
  // pick end NAV = nearest on/before toDate
  const end = [...sorted].reverse().find((h) => h.jsDate <= toDate);

  if (!start || !end) {
    return { needs_review: true, reason: "Insufficient NAV data" };
  }

  const durationMs = end.jsDate - start.jsDate;
  const years = durationMs / (1000 * 60 * 60 * 24 * 365);

  const simpleReturn = ((end.nav - start.nav) / start.nav) * 100;
  const annualizedReturn =
    years >= 0.08 // ~30 days
      ? (Math.pow(end.nav / start.nav, 1 / years) - 1) * 100
      : null;

  return {
    startDate: formatDate(start.jsDate),
    endDate: formatDate(end.jsDate),
    startNAV: start.nav,
    endNAV: end.nav,
    simpleReturn: simpleReturn.toFixed(2),
    annualizedReturn: annualizedReturn ? annualizedReturn.toFixed(2) : null,
  };
}

export async function GET(request, { params }) {
  const { code } = params;
  const { searchParams } = new URL(request.url);

  const period = searchParams.get("period");
  const from = searchParams.get("from");
  const to = searchParams.get("to");

  const cacheKey = `scheme_${code}`;
  try {
    // 1. Get cached scheme data
    let schemeData = getCached(cacheKey);

    if (!schemeData) {
      const res = await fetch(`${BASE_URL}/${code}`);
      if (!res.ok) {
        return Response.json(
          { ok: false, error: "Failed to fetch scheme data" },
          { status: res.status }
        );
      }
      const raw = await res.json();
      const history = (raw.data || []).map((h) => ({
        date: h.date,
        nav: parseFloat(h.nav),
      }));
      schemeData = { history };
      setCached(cacheKey, schemeData, 12 * 60 * 60 * 1000);
    }

    const history = schemeData.history;

    // 2. Figure out from/to dates
    let fromDate, toDate;
    const today = new Date();

    if (period) {
      // standard periods
      toDate = today;
      if (period === "1m") fromDate = new Date(today.setMonth(today.getMonth() - 1));
      else if (period === "3m") fromDate = new Date(today.setMonth(today.getMonth() - 3));
      else if (period === "6m") fromDate = new Date(today.setMonth(today.getMonth() - 6));
      else if (period === "1y") fromDate = new Date(today.setFullYear(today.getFullYear() - 1));
      else {
        return Response.json(
          { ok: false, error: "Invalid period" },
          { status: 400 }
        );
      }
    } else if (from && to) {
      fromDate = new Date(from);
      toDate = new Date(to);
    } else {
      return Response.json(
        { ok: false, error: "Provide ?period= OR from & to dates" },
        { status: 400 }
      );
    }

    // 3. Calculate
    const result = calculateReturns(history, fromDate, toDate);

    return Response.json({ ok: true, code, result });
  } catch (err) {
    console.error("Error in /api/scheme/[code]/returns:", err);
    return Response.json(
      { ok: false, error: "Internal Server Error", message: err.message },
      { status: 500 }
    );
  }
}
