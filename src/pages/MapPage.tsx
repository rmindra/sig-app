import { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import defaultCsv from "../data/baru.csv?raw";
import provincesGeoJson from "../data/34_prov.json";
import {
	buildOverview,
	formatDecimal,
	formatNumber,
	getRatioLevel,
	normalizeProvinceName,
	type EnrichedProvinceRecord,
	type RatioLevel,
} from "../data/provinceData";
import { useProvinceDataset } from "../hooks/useProvinceDataset";

const escapeHtml = (value: string) =>
	value
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;")
		.replaceAll('"', "&quot;")
		.replaceAll("'", "&#39;");

type ProvinceFeatureProperties = {
	shapeName?: string;
};

type ProvinceFeature = {
	type: "Feature";
	properties: ProvinceFeatureProperties;
	geometry: {
		type: "Polygon" | "MultiPolygon";
		coordinates: number[][][] | number[][][][];
	};
};

type ProvinceFeatureCollection = {
	type: "FeatureCollection";
	features: ProvinceFeature[];
};

const ratioColors: Record<RatioLevel, string> = {
	low: "#dc2626",
	mid: "#f59e0b",
	high: "#16a34a",
};

const buildProvincePopup = (record: EnrichedProvinceRecord) => {
	const hospitalCount = record.hospitalGeneral + record.hospitalSpecial;
	const puskesmasCount =
		record.puskesmasInpatient + record.puskesmasOutpatient;
	const totalPopulation = record.populationThousands;

	return `
		<div class="popup-card">
			<div class="popup-header">
				<div class="popup-title">Provinsi: ${escapeHtml(record.province)}</div>
				<button type="button" class="popup-close" aria-label="Close popup">×</button>
			</div>
			<div class="popup-row"><span>row_id:</span><strong>${record.rowId}</strong></div>
			<div class="popup-row"><span>Jumlah Rumah Sakit Umum:</span><strong>${formatNumber.format(record.hospitalGeneral)}</strong></div>
			<div class="popup-row"><span>Jumlah Rumah Sakit Khusus:</span><strong>${formatNumber.format(record.hospitalSpecial)}</strong></div>
			<div class="popup-row"><span>Jumlah Puskesmas Rawat Inap:</span><strong>${formatNumber.format(record.puskesmasInpatient)}</strong></div>
			<div class="popup-row"><span>Jumlah Puskesmas Non Rawat Inap:</span><strong>${formatNumber.format(record.puskesmasOutpatient)}</strong></div>
			<div class="popup-row"><span>Jumlah RS:</span><strong>${formatNumber.format(hospitalCount)}</strong></div>
			<div class="popup-row"><span>Jumlah Puskesmas:</span><strong>${formatNumber.format(puskesmasCount)}</strong></div>
			<div class="popup-row"><span>Jumlah Faskes:</span><strong>${formatNumber.format(record.totalFacilities)}</strong></div>
			<div class="popup-row"><span>Jumlah Penduduk:</span><strong>${formatDecimal.format(totalPopulation)}</strong></div>
			<div class="popup-row"><span>Latitude:</span><strong>${formatDecimal.format(record.latitude)}° S</strong></div>
			<div class="popup-row"><span>Longitude:</span><strong>${formatDecimal.format(record.longitude)}° E</strong></div>
			<div class="popup-row"><span>rasio_faskes:</span><strong>${formatDecimal.format(record.facilitiesPer100k)}</strong></div>
			<div class="popup-bar">
				<div class="popup-bar-labels">
					<span>Penduduk</span>
					<span>Faskes</span>
				</div>
				<div class="popup-bars">
					<div class="popup-bar-pop" style="width:${Math.min(100, Math.max(18, totalPopulation / 600))}%"></div>
					<div class="popup-bar-faskes" style="width:${Math.min(100, Math.max(18, record.totalFacilities * 2.2))}%"></div>
				</div>
				<div class="popup-hint">
					${formatDecimal.format(totalPopulation / record.totalFacilities)} ribu penduduk per faskes, ${formatDecimal.format(record.facilitiesPer100k)} faskes per 100 ribu jiwa
				</div>
			</div>
			<div class="popup-footnote">Total fasilitas = RSU + RSK + Puskesmas rawat inap + non rawat inap. Area provinsi diwarnai mengikuti rasio faskes.</div>
		</div>
	`;
};

const buildMissingPopup = (provinceName: string) => `
	<div class="popup-card">
		<div class="popup-header">
			<div class="popup-title">Provinsi: ${escapeHtml(provinceName)}</div>
			<button type="button" class="popup-close" aria-label="Close popup">×</button>
		</div>
		<div class="popup-row"><span>Status data:</span><strong>Belum tersedia</strong></div>
		<div class="popup-footnote">Tambahkan data faskes agar area provinsi dapat dihitung.</div>
	</div>
`;

function MapPage() {
	const [csvText] = useState(defaultCsv);
	const [query, setQuery] = useState("");
	const [ratioFilter, setRatioFilter] = useState<"all" | RatioLevel>("all");
	const { enrichedRecords, ratioThresholds } = useProvinceDataset(
		csvText,
		query,
	);
	const filteredRecords = useMemo(() => {
		if (ratioFilter === "all") {
			return enrichedRecords;
		}

		return enrichedRecords.filter(
			(record) =>
				getRatioLevel(record.facilitiesPer100k, ratioThresholds) ===
				ratioFilter,
		);
	}, [enrichedRecords, ratioFilter, ratioThresholds]);
	const overviewAll = useMemo(
		() => buildOverview(enrichedRecords),
		[enrichedRecords],
	);
	const filteredOverview = useMemo(
		() => buildOverview(filteredRecords),
		[filteredRecords],
	);

	const provinceLookup = useMemo(() => {
		const lookup = new Map<string, EnrichedProvinceRecord>();

		filteredRecords.forEach((record) => {
			lookup.set(normalizeProvinceName(record.province), record);
		});

		return lookup;
	}, [filteredRecords]);

	const mapRef = useRef<L.Map | null>(null);
	const mapContainerRef = useRef<HTMLDivElement | null>(null);
	const geoLayerRef = useRef<L.GeoJSON | null>(null);

	useEffect(() => {
		if (!mapContainerRef.current || mapRef.current) {
			return;
		}

		const map = L.map(mapContainerRef.current, {
			zoomControl: false,
			attributionControl: true,
		}).setView([-2.5, 118], 4.4);

		L.control.zoom({ position: "topright" }).addTo(map);

		L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
			attribution:
				'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
			maxZoom: 19,
		}).addTo(map);

		mapRef.current = map;

		requestAnimationFrame(() => map.invalidateSize());

		return () => {
			map.remove();
			mapRef.current = null;
			geoLayerRef.current = null;
		};
	}, []);

	useEffect(() => {
		const map = mapRef.current;
		if (!map) {
			return;
		}

		const featureCollection = provincesGeoJson as ProvinceFeatureCollection;
		const getRecordForFeature = (feature: ProvinceFeature) =>
			provinceLookup.get(
				normalizeProvinceName(feature.properties?.shapeName ?? ""),
			);

		const getFeatureStyle = (record?: EnrichedProvinceRecord) => {
			if (!record) {
				return {
					color: "rgba(148, 163, 184, 0.4)",
					weight: 1,
					fillColor: "#1f2937",
					fillOpacity: 0.18,
				};
			}

			const ratioLevel = getRatioLevel(
				record.facilitiesPer100k,
				ratioThresholds,
			);

			return {
				color: "rgba(15, 23, 42, 0.75)",
				weight: 1.2,
				fillColor: ratioColors[ratioLevel],
				fillOpacity: 0.74,
			};
		};

		if (geoLayerRef.current) {
			geoLayerRef.current.remove();
			geoLayerRef.current = null;
		}

		const filteredBounds = L.latLngBounds([]);

		const geoLayer = L.geoJSON(featureCollection, {
			style: (feature) =>
				getFeatureStyle(
					feature
						? getRecordForFeature(feature as ProvinceFeature)
						: undefined,
				),
			onEachFeature: (feature, layer) => {
				const record = getRecordForFeature(feature as ProvinceFeature);
				const provinceName =
					feature.properties?.shapeName ?? "Provinsi";
				const popupHtml = record
					? buildProvincePopup(record)
					: buildMissingPopup(provinceName);
				const baseStyle = getFeatureStyle(record);
				const styledLayer = layer as L.Path;

				layer.bindPopup(popupHtml, {
					closeButton: false,
					autoPanPadding: [24, 24],
					className: "province-popup",
					maxWidth: 340,
				});

				layer.on("popupopen", (event) => {
					const popupElement = event.popup.getElement();
					const closeButton =
						popupElement?.querySelector<HTMLButtonElement>(
							".popup-close",
						);

					if (closeButton) {
						closeButton.onclick = () => layer.closePopup();
					}
				});

				layer.on("mouseover", () => {
					styledLayer.setStyle({
						weight: 2.2,
						color: "#f8fafc",
						fillOpacity: record ? 0.9 : 0.35,
					});
				});

				layer.on("mouseout", () => {
					styledLayer.setStyle(baseStyle);
				});

				if (record && "getBounds" in layer) {
					filteredBounds.extend((layer as L.Polygon).getBounds());
				}
			},
		});

		geoLayer.addTo(map);
		geoLayerRef.current = geoLayer;

		const targetBounds = filteredBounds.isValid()
			? filteredBounds
			: geoLayer.getBounds();

		if (targetBounds.isValid()) {
			map.fitBounds(targetBounds.pad(0.12), { maxZoom: 6 });
		}
	}, [provinceLookup, ratioThresholds]);

	const ratioLegend = useMemo(() => {
		if (filteredRecords.length === 0) {
			return {
				low: "-",
				mid: "-",
				high: "-",
			};
		}

		const lowValue = formatDecimal.format(ratioThresholds.low);
		const highValue = formatDecimal.format(ratioThresholds.high);

		return {
			low: lowValue,
			mid: `${lowValue} - ${highValue}`,
			high: highValue,
		};
	}, [filteredRecords.length, ratioThresholds]);

	return (
		<main className="map-page">
			<header className="topbar">
				<div className="brand-block">
					<span className="eyebrow">
						SIG kesehatan provinsi di Indonesia
					</span>
					<h1>Peta rasio fasilitas kesehatan per provinsi 2025</h1>
				</div>

				<div className="toolbar">
					<label className="search-box search-box--compact">
						<span>Cari provinsi</span>
						<input
							type="search"
							placeholder="Jawa, Papua, Bali..."
							value={query}
							onChange={(event) => setQuery(event.target.value)}
						/>
					</label>
					<label className="filter-box">
						<span>Filter kategori</span>
						<select
							value={ratioFilter}
							onChange={(event) =>
								setRatioFilter(
									event.target.value as "all" | RatioLevel,
								)
							}
						>
							<option value="all">Semua kategori</option>
							<option value="high">Aman</option>
							<option value="mid">Hati-hati</option>
							<option value="low">Waspada</option>
						</select>
					</label>
				</div>
			</header>

			<section className="map-hero">
				<article className="metric-card">
					<span>Paling aman</span>
					<strong>{overviewAll.topDensity?.province ?? "-"}</strong>
					<p>
						{overviewAll.topDensity
							? `${overviewAll.topDensity.ratioLabel} faskes / 100 ribu jiwa`
							: "Tidak ada data yang cocok."}
					</p>
				</article>
				<article className="metric-card">
					<span>Paling waspada</span>
					<strong>
						{overviewAll.lowestDensity?.province ?? "-"}
					</strong>
					<p>
						{overviewAll.lowestDensity
							? `${formatDecimal.format(overviewAll.lowestDensity.populationPerFacility)} ribu jiwa per faskes`
							: "Tidak ada data yang cocok."}
					</p>
				</article>
				<article className="metric-card">
					<span>Provinsi tampil</span>
					<strong>
						{formatNumber.format(filteredRecords.length)}
					</strong>
					<p>Dari total provinsi di data.</p>
				</article>
				<article className="metric-card metric-card--accent">
					<span>Total penduduk</span>
					<strong>
						{formatNumber.format(filteredOverview.totalPopulation)}
					</strong>
					<p>
						{formatDecimal.format(filteredOverview.totalPopulation)}{" "}
						ribu jiwa
					</p>
				</article>
				<article className="metric-card metric-card--muted">
					<span>Total faskes</span>
					<strong>
						{formatNumber.format(filteredOverview.totalFacilities)}
					</strong>
					<p>
						{formatDecimal.format(
							filteredOverview.avgFacilitiesPer100k,
						)}{" "}
						faskes / 100 ribu jiwa
					</p>
				</article>
				<article className="metric-card metric-card--muted">
					<span>Penduduk terbesar</span>
					<strong>
						{overviewAll.topPopulation?.province ?? "-"}
					</strong>
					<p>
						{overviewAll.topPopulation
							? `${formatDecimal.format(overviewAll.topPopulation.populationThousands)} ribu jiwa`
							: "-"}
					</p>
				</article>
			</section>

			<section className="map-stage">
				<div className="map-legend">
					<div className="legend-item">
						<span className="legend-chip low">Waspada</span>
						<span className="legend-value">
							≤ {ratioLegend.low} faskes / 100 ribu
						</span>
					</div>
					<div className="legend-item">
						<span className="legend-chip mid">Hati-hati</span>
						<span className="legend-value">
							{ratioLegend.mid} faskes / 100 ribu
						</span>
					</div>
					<div className="legend-item">
						<span className="legend-chip high">Aman</span>
						<span className="legend-value">
							&gt; {ratioLegend.high} faskes / 100 ribu
						</span>
					</div>
					<p>
						Warna area provinsi menunjukkan rasio faskes terhadap
						jumlah penduduk.
					</p>
				</div>
				<div className="map-frame map-frame--fullscreen">
					<div ref={mapContainerRef} className="map-canvas" />
				</div>
			</section>
		</main>
	);
}

export default MapPage;
