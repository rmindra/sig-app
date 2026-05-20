import { useMemo, useState } from "react";
import defaultCsv from "../data/baru.csv?raw";
import {
	formatDecimal,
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

function AnalysisPage() {
	const [csvText] = useState(defaultCsv);
	const { enrichedRecords, ratioThresholds } = useProvinceDataset(
		csvText,
		"",
	);

	const ratioSummary = useMemo(() => {
		return enrichedRecords.reduce(
			(acc, record) => {
				const level = getRatioLevel(
					record.facilitiesPer100k,
					ratioThresholds,
				);
				acc[level] += 1;
				return acc;
			},
			{ low: 0, mid: 0, high: 0 },
		);
	}, [enrichedRecords, ratioThresholds]);

	const lowestRatio = useMemo(
		() =>
			buildRanking(
				enrichedRecords,
				(a, b) => a.facilitiesPer100k - b.facilitiesPer100k,
				8,
			),
		[enrichedRecords],
	);

	const highestPopulationPressure = useMemo(
		() =>
			buildRanking(
				enrichedRecords,
				(a, b) => b.populationPerFacility - a.populationPerFacility,
				8,
			),
		[enrichedRecords],
	);

	return (
		<main className="content-page">
			<header className="page-header">
				<div>
					<span className="eyebrow">Analisa</span>
					<h2>Analisa prioritas pemerataan faskes</h2>
					<p>
						Analisa berbasis rasio faskes dan beban penduduk per
						fasilitas. Gunakan daftar prioritas ini untuk rencana
						pemerataan.
					</p>
				</div>
			</header>

			<section className="analysis-grid">
				<article className="panel-card panel-card--tint">
					<header>
						<h3>Distribusi kategori rasio</h3>
						<p>Proporsi provinsi per kategori rasio.</p>
					</header>
					<div className="ratio-stack">
						<div className="ratio-row low">
							<span>{ratioCategoryLabel.low}</span>
							<strong>{ratioSummary.low} provinsi</strong>
						</div>
						<div className="ratio-row mid">
							<span>{ratioCategoryLabel.mid}</span>
							<strong>{ratioSummary.mid} provinsi</strong>
						</div>
						<div className="ratio-row high">
							<span>{ratioCategoryLabel.high}</span>
							<strong>{ratioSummary.high} provinsi</strong>
						</div>
					</div>
				</article>
				<article className="panel-card">
					<header>
						<h3>Prioritas rasio terendah</h3>
						<p>Provinsi dengan rasio faskes paling rendah.</p>
					</header>
					<ul className="rank-list">
						{lowestRatio.map((record) => {
							const level = getRatioLevel(
								record.facilitiesPer100k,
								ratioThresholds,
							);
							return (
								<li key={`analysis-low-${record.province}`}>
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
						<h3>Beban penduduk per faskes</h3>
						<p>
							Semakin tinggi nilainya, semakin berat beban
							layanan.
						</p>
					</header>
					<ul className="rank-list">
						{highestPopulationPressure.map((record) => {
							const level = getRatioLevel(
								record.facilitiesPer100k,
								ratioThresholds,
							);
							return (
								<li key={`analysis-pop-${record.province}`}>
									<div>
										<strong>{record.province} </strong>
										<span>
											{formatDecimal.format(
												record.populationPerFacility,
											)}{" "}
											ribu jiwa per faskes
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

export default AnalysisPage;
