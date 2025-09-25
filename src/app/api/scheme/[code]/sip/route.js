// src/app/api/scheme/[code]/sip/route.js
import { getCached, setCached } from '../../../../../lib/cache';

const BASE_URL = 'https://api.mfapi.in/mf';

// Helper: convert DD-MM-YYYY -> JS Date
function parseDDMMYYYY(str) {
  const [dd, mm, yyyy] = str.split('-').map(Number);
  return new Date(yyyy, mm - 1, dd);
}

// Helper: convert YYYY-MM-DD -> JS Date
function parseISODate(str) {
  const [yyyy, mm, dd] = str.split('-').map(Number);
  return new Date(yyyy, mm - 1, dd);
}

// Helper: add months while keeping same day if possible
function addMonthsKeepingDay(date, months) {
  const d = new Date(date);
  const day = d.getDate();
  d.setMonth(d.getMonth() + months);
  if (d.getDate() !== day) d.setDate(0); // adjust for overflow
  return d;
}

// Find NAV on or before target date
function findNavOnOrBefore(historyAsc, targetDate) {
  for (let i = historyAsc.length - 1; i >= 0; i--) {
    if (historyAsc[i].jsDate <= targetDate) return historyAsc[i];
  }
  return null;
}

export async function POST(request, { params }) {
  const { code } = params;

  try {
    const body = await request.json();
    const { amount, frequency = 'monthly', from, to } = body;

    if (!amount || !from || !to) {
      return Response.json({ error: 'Missing fields: amount, from, to' }, { status: 400 });
    }

    const fromDate = parseISODate(from);
    const toDate = parseISODate(to);

    // 1. Fetch scheme history (cache first)
    const cacheKey = `scheme_${code}`;
    let scheme = getCached(cacheKey);

    if (!scheme) {
      const res = await fetch(`${BASE_URL}/${code}`);
      if (!res.ok) {
        return Response.json({ error: 'Failed to fetch scheme data' }, { status: res.status });
      }
      const raw = await res.json();
      scheme = {
        history: (raw.data || []).map((h) => ({
          jsDate: parseDDMMYYYY(h.date),
          nav: parseFloat(h.nav),
        })),
      };
      setCached(cacheKey, scheme, 12 * 60 * 60 * 1000); // cache 12h
    }

    const history = [...scheme.history].sort((a, b) => a.jsDate - b.jsDate);
    if (!history.length) return Response.json({ error: 'No NAV history' }, { status: 422 });

    // 2. SIP loop
    let totalUnits = 0;
    let totalInvested = 0;

    let cur = new Date(fromDate);
    while (cur <= toDate) {
      const navEntry = findNavOnOrBefore(history, cur);
      if (navEntry && navEntry.nav > 0) {
        totalUnits += amount / navEntry.nav;
        totalInvested += amount;
      }

      // advance date
      cur =
        frequency === 'monthly'
          ? addMonthsKeepingDay(cur, 1)
          : frequency === 'quarterly'
          ? addMonthsKeepingDay(cur, 3)
          : frequency === 'yearly'
          ? addMonthsKeepingDay(cur, 12)
          : addMonthsKeepingDay(cur, 1);
    }

    if (totalInvested === 0) {
      return Response.json({ error: 'No valid SIPs in given range' }, { status: 422 });
    }

    // 3. Final calculations
    const latest = history[history.length - 1];
    const currentValue = totalUnits * latest.nav;

    const absoluteReturn = ((currentValue - totalInvested) / totalInvested) * 100;

    const years = (toDate - fromDate) / (1000 * 60 * 60 * 24 * 365);
    const annualizedReturn =
      years >= 0.08 // ~30 days
        ? (Math.pow(currentValue / totalInvested, 1 / years) - 1) * 100
        : null;

    // 4. Response
    return Response.json({
      totalInvested: +totalInvested.toFixed(2),
      totalUnits: +totalUnits.toFixed(6),
      currentValue: +currentValue.toFixed(2),
      absoluteReturn: +absoluteReturn.toFixed(2),
      annualizedReturn: annualizedReturn !== null ? +annualizedReturn.toFixed(2) : null,
    });
  } catch (err) {
    console.error('SIP API Error:', err);
    return Response.json({ error: 'Internal Server Error', message: err.message }, { status: 500 });
  }
}
