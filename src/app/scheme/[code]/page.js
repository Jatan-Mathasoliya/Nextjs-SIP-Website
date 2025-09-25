"use client";
import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  Box,
  Typography,
  Card,
  CardContent,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  CircularProgress,
  Grid,
} from "@mui/material";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";

function computeReturns(navData) {
  // navData: [{date, nav}...], sorted DESC by date
  if (!navData || navData.length === 0) return {};
  const getReturn = (months) => {
    const now = navData[0];
    const past = navData.find((d) => {
      const nowDate = new Date(now.date);
      const dDate = new Date(d.date);
      const diff = (nowDate - dDate) / (1000 * 60 * 60 * 24 * 30.44); // months
      return diff >= months - 0.5 && diff <= months + 0.5;
    });
    if (!past) return null;
    return (((now.nav - past.nav) / past.nav) * 100).toFixed(2);
  };
  return {
    "1m": getReturn(1),
    "3m": getReturn(3),
    "6m": getReturn(6),
    "1y": getReturn(12),
  };
}

export default function SchemeDetailPage() {
  const params = useParams();
  const code = params?.code;
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    async function fetchScheme() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/scheme/${code}`);
        const json = await res.json();
        if (json.ok) {
          setData(json.data);
        } else {
          setError(json.error || "Failed to fetch data");
        }
      } catch (e) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    }
    if (code) fetchScheme();
  }, [code]);

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="60vh">
        <CircularProgress />
      </Box>
    );
  }
  if (error) {
    return (
      <Box color="error.main" p={4} textAlign="center">
        <Typography variant="h6">Error: {error}</Typography>
      </Box>
    );
  }
  if (!data) return null;

  // Metadata
  const meta = data.meta || {};
  // NAV data: array of {date, nav}, sorted DESC
  const navData = (data.nav || []).slice().reverse(); // for chart, oldest to newest
  // Returns
  const returns = computeReturns(data.nav || []);

  return (
    <Box p={2}>
      <Typography variant="h4" gutterBottom>
        {meta.schemeName || "Scheme Detail"}
      </Typography>
      <Grid container spacing={4}>
        <Grid item xs={12} md={8}>
          <Card sx={{ minWidth: 350 }}>
            <CardContent>
              <Typography variant="subtitle1">Fund House:</Typography>
              <Typography gutterBottom>{meta.amc || "-"}</Typography>
              <Typography variant="subtitle1">Category:</Typography>
              <Typography gutterBottom>{meta.category || "-"}</Typography>
              <Typography variant="subtitle1">ISIN:</Typography>
              <Typography gutterBottom>{meta.isinDivPayoutAndGrowth || meta.isinDivReinvestment || meta.isin || "-"}</Typography>
              <Typography variant="subtitle1">Scheme Code:</Typography>
              <Typography gutterBottom>{meta.schemeCode || code}</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} md={4}>
          <Card sx={{ minWidth: 350 }}>
            <CardContent>
              <Typography variant="subtitle1" gutterBottom>NAV Chart (1 Year)</Typography>
              {navData.length > 0 ? (
                <ResponsiveContainer width="100%" height={250}>
                  <LineChart data={navData.slice(-365)}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" minTickGap={30} tickFormatter={(d) => d.slice(5)} />
                    <YAxis domain={["auto", "auto"]} />
                    <Tooltip formatter={(v) => v.toFixed(2)} />
                    <Line type="monotone" dataKey="nav" stroke="#1976d2" dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <Typography>No NAV data available.</Typography>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>
      <Box mt={4}>
        <Typography variant="h6" gutterBottom>Returns Table</Typography>
        <TableContainer component={Paper}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Period</TableCell>
                <TableCell>Return (%)</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {Object.entries(returns).map(([period, value]) => (
                <TableRow key={period}>
                  <TableCell>{period}</TableCell>
                  <TableCell>{value !== null ? value : "-"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Box>
    </Box>
  );
}
