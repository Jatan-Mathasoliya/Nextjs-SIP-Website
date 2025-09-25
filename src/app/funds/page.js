
"use client";
import React, { useEffect, useState, useMemo } from "react";
import {
	Grid,
	Card,
	CardContent,
	Typography,
	TextField,
	CircularProgress,
	Box,
	Accordion,
	AccordionSummary,
	AccordionDetails,
} from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import Link from "next/link";

// Helper to group schemes by fund house and category
function groupSchemes(schemes) {
	const grouped = {};
	for (const scheme of schemes) {
		const house = scheme.amc || "Unknown Fund House";
		const category = scheme.category || "Other";
		if (!grouped[house]) grouped[house] = {};
		if (!grouped[house][category]) grouped[house][category] = [];
		grouped[house][category].push(scheme);
	}
	return grouped;
}

const MAX_SCHEMES = 50;

export default function FundsPage() {
	const [schemes, setSchemes] = useState([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState(null);
	const [search, setSearch] = useState("");

	useEffect(() => {
		async function fetchSchemes() {
			setLoading(true);
			setError(null);
			try {
				const res = await fetch("/api/mf");
				const json = await res.json();
				if (json.ok) {
					setSchemes(json.data);
				} else {
					setError(json.error || "Failed to fetch data");
				}
			} catch (e) {
				setError(e.message);
			} finally {
				setLoading(false);
			}
		}
		fetchSchemes();
	}, []);


		// Filtered, limited, and grouped data
		const { filteredGrouped, totalCount, limitedCount } = useMemo(() => {
			let filtered = schemes;
			if (search.trim()) {
				const q = search.trim().toLowerCase();
				filtered = schemes.filter((s) =>
					s.schemeName?.toLowerCase().includes(q)
				);
			}
			const totalCount = filtered.length;
			const limited = filtered.slice(0, MAX_SCHEMES);
			return {
				filteredGrouped: groupSchemes(limited),
				totalCount,
				limitedCount: limited.length,
			};
		}, [schemes, search]);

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

		return (
			<Box p={2}>
				<Typography variant="h4" gutterBottom>
					Fund Search / Listing
				</Typography>
				<TextField
					label="Search by Scheme Name"
					variant="outlined"
					fullWidth
					margin="normal"
					value={search}
					onChange={(e) => setSearch(e.target.value)}
				/>
						{totalCount > MAX_SCHEMES && (
							<Typography color="warning.main" mb={2}>
								Showing first {MAX_SCHEMES} of {totalCount} schemes. Please refine your search for more specific results.
							</Typography>
						)}
				{Object.keys(filteredGrouped).length === 0 ? (
					<Typography>No schemes found.</Typography>
				) : (
					Object.entries(filteredGrouped).map(([house, categories]) => (
						<Accordion key={house} defaultExpanded>
							<AccordionSummary expandIcon={<ExpandMoreIcon />}>
								<Typography variant="h6">{house}</Typography>
							</AccordionSummary>
							<AccordionDetails>
								{Object.entries(categories).map(([category, schemes]) => (
									<Box key={category} mb={3}>
										<Typography variant="subtitle1" color="primary" gutterBottom>
											{category}
										</Typography>
										<Grid container spacing={2}>
											{schemes.map((scheme) => (
												<Grid item xs={12} sm={6} md={4} lg={3} key={scheme.schemeCode}>
													<Link href={`/scheme/${scheme.schemeCode}`} passHref legacyBehavior>
														<Card component="a" sx={{ cursor: "pointer", height: "100%" }}>
															<CardContent>
																<Typography variant="body1" fontWeight={600} gutterBottom>
																	{scheme.schemeName}
																</Typography>
																<Typography variant="body2" color="text.secondary">
																	Code: {scheme.schemeCode}
																</Typography>
															</CardContent>
														</Card>
													</Link>
												</Grid>
											))}
										</Grid>
									</Box>
								))}
							</AccordionDetails>
						</Accordion>
					))
				)}
			</Box>
		);
}
  