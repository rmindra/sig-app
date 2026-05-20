import { useMemo, useState } from "react";
import defaultCsv from "../data/baru.csv?raw";
import {
	formatDecimal,
	formatNumber,
	getRatioLevel,
	ratioCategoryLabel,
	type EnrichedProvinceRecord,
} from "../data/provinceData";
import { useProvinceDataset } from "../hooks/useProvinceDataset";

const buildRanking = (
	records: EnrichedProvinceRecord[],
	sort: (
		left: EnrichedProvinceRecord,
		right: EnrichedProvinceRecord,
	) => number,
	limit: number,
) => [...records].sort(sort).slice(0, limit);

function DashboardPage() {
	const [csvText] = useState(defaultCsv);
	const { enrichedRecords, overview, ratioThresholds } = useProvinceDataset(
		csvText,
		"",
	);

	const topFacilities = useMemo(
		() =>
			buildRanking(
				enrichedRecords,
				(a, b) => b.totalFacilities - a.totalFacilities,
				4,
			),
		[enrichedRecords],
	);

	const topRatio = useMemo(
		() =>
			buildRanking(
				enrichedRecords,
				(a, b) => b.facilitiesPer100k - a.facilitiesPer100k,
				4,
			),
		[enrichedRecords],
	);

	const lowRatio = useMemo(
		() =>
			buildRanking(
				enrichedRecords,
				(a, b) => a.facilitiesPer100k - b.facilitiesPer100k,
				4,
			),
		[enrichedRecords],
	);

	return (
		<main className="content-page dashboard-page">
			<header className="page-header">
				<div>
					<span className="eyebrow">Dashboard</span>
					<h2>Ringkasan ketersediaan faskes</h2>
					<p>
						Kombinasi jumlah faskes dan rasio faskes terhadap
						penduduk. Gunakan dashboard ini untuk memantau provinsi
						yang perlu prioritas intervensi.
					</p>
				</div>
			</header>

			<section className="dashboard-grid">
				<article className="metric-card">
					<span>Total provinsi</span>
					<strong>
						{formatNumber.format(enrichedRecords.length)}
					</strong>
					<p>Data terverifikasi dari CSV terbaru.</p>
				</article>
				<article className="metric-card metric-card--accent">
					<span>Rata-rata rasio</span>
					<strong>
						{formatDecimal.format(overview.avgFacilitiesPer100k)}{" "}
						faskes
					</strong>
					<p>Per 100 ribu jiwa.</p>
				</article>
				<article className="metric-card">
					<span>Provinsi terpadat faskes</span>
					<strong>{overview.topDensity?.province ?? "-"}</strong>
					<p>
						{overview.topDensity
							? `${overview.topDensity.ratioLabel} faskes / 100 ribu jiwa`
							: "-"}
					</p>
				</article>
				<article className="metric-card metric-card--muted">
					<span>Provinsi terendah rasio</span>
					<strong>{overview.lowestDensity?.province ?? "-"}</strong>
					<p>
						{overview.lowestDensity
							? `${formatDecimal.format(overview.lowestDensity.populationPerFacility)} ribu jiwa per faskes`
							: "-"}
					</p>
				</article>
			</section>

			<section className="panel-grid">
				<article className="panel-card">
					<header>
						<h3>Top 6 total faskes</h3>
						<p>Jumlah fasilitas terbesar.</p>
					</header>
					<ul className="rank-list">
						{topFacilities.map((record) => (
							<li key={`total-${record.province}`}>
								<div>
									<strong>{record.province} </strong>
									<span>
										{formatNumber.format(
											record.totalFacilities,
										)}{" "}
										faskes
									</span>
								</div>
								<span className="value-chip">
									{formatDecimal.format(
										record.facilitiesPer100k,
									)}{" "}
									/ 100 ribu
								</span>
							</li>
						))}
					</ul>
				</article>
				<article className="panel-card">
					<header>
						<h3>Rasio terbaik</h3>
						<p>Provinsi dengan rasio faskes tertinggi.</p>
					</header>
					<ul className="rank-list">
						{topRatio.map((record) => {
							const level = getRatioLevel(
								record.facilitiesPer100k,
								ratioThresholds,
							);
							return (
								<li key={`ratio-top-${record.province}`}>
									<div>
										<strong>{record.province} </strong>
										<span>
											{formatDecimal.format(
												record.facilitiesPer100k,
											)}{" "}
											faskes / 100 ribu
										</span>
									</div>
									<span className={`status-pill ${level}`}>
										{ratioCategoryLabel[level]}
									</span>
								</li>
							);
						})}
					</ul>
				</article>
				<article className="panel-card">
					<header>
						<h3>Rasio terendah</h3>
						<p>Lokasi prioritas perbaikan layanan.</p>
					</header>
					<ul className="rank-list">
						{lowRatio.map((record) => {
							const level = getRatioLevel(
								record.facilitiesPer100k,
								ratioThresholds,
							);
							return (
								<li key={`ratio-low-${record.province}`}>
									<div>
										<strong>{record.province} </strong>
										<span>
											{formatDecimal.format(
												record.facilitiesPer100k,
											)}{" "}
											faskes / 100 ribu
										</span>
									</div>
									<span className={`status-pill ${level}`}>
										{ratioCategoryLabel[level]}
									</span>
								</li>
							);
						})}
					</ul>
				</article>
			</section>
		</main>
	);
}

export default DashboardPage;
