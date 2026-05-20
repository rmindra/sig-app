import Papa from "papaparse";

type RawRow = Record<string, string>;

export type ProvinceRecord = {
	rowId: number;
	province: string;
	hospitalGeneral: number;
	hospitalSpecial: number;
	puskesmasInpatient: number;
	puskesmasOutpatient: number;
	populationThousands: number;
	latitude: number;
	longitude: number;
};

export type EnrichedProvinceRecord = ProvinceRecord & {
	totalFacilities: number;
	facilitiesPer100k: number;
	populationPerFacility: number;
	puskesmasShare: number;
	ratioLabel: string;
};

export type OverviewStats = {
	totalFacilities: number;
	totalPopulation: number;
	avgFacilitiesPer100k: number;
	topDensity?: EnrichedProvinceRecord;
	topPopulation?: EnrichedProvinceRecord;
	lowestDensity?: EnrichedProvinceRecord;
};

export type RatioThresholds = {
	low: number;
	high: number;
};

export type RatioLevel = "low" | "mid" | "high";

export const ratioCategoryLabel: Record<RatioLevel, string> = {
	low: "Waspada",
	mid: "Hati-hati",
	high: "Aman",
};

export const formatNumber = new Intl.NumberFormat("id-ID");
export const formatDecimal = new Intl.NumberFormat("id-ID", {
	maximumFractionDigits: 1,
	minimumFractionDigits: 1,
});

const parseNumber = (value: string | undefined): number | null => {
	if (!value) {
		return null;
	}

	const normalized = value.replace(",", ".").trim();
	if (normalized.length === 0) {
		return null;
	}

	const parsed = Number(normalized);
	return Number.isFinite(parsed) ? parsed : null;
};

export const normalizeProvinceName = (value: string) =>
	value
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, " ")
		.trim();

export const parseCsv = (csvText: string): ProvinceRecord[] => {
	const parsed = Papa.parse<RawRow>(csvText, {
		header: true,
		skipEmptyLines: "greedy",
	});

	return parsed.data
		.map((row: RawRow, index: number) => {
			const province = row.Provinsi?.trim() ?? "";
			const hospitalGeneral = parseNumber(row["Jumlah Rumah Sakit Umum"]);
			const hospitalSpecial =
				parseNumber(row["Jumlah Rumah Sakit Khusus"]) ?? 0;
			const puskesmasInpatient = parseNumber(
				row["Jumlah Puskesmas Rawat Inap"],
			);
			const puskesmasOutpatient = parseNumber(
				row["Jumlah Puskesmas Non Rawat Inap"],
			);
			const populationThousands = parseNumber(
				row[
					"Jumlah Penduduk Menurut Provinsi di Indonesia (Ribu Jiwa)"
				],
			);
			const latitude = parseNumber(row.Latitude);
			const longitude = parseNumber(row.Longitude);

			if (
				!province ||
				hospitalGeneral === null ||
				puskesmasInpatient === null ||
				puskesmasOutpatient === null ||
				populationThousands === null ||
				latitude === null ||
				longitude === null
			) {
				return null;
			}

			return {
				rowId: index + 1,
				province,
				hospitalGeneral,
				hospitalSpecial,
				puskesmasInpatient,
				puskesmasOutpatient,
				populationThousands,
				latitude,
				longitude,
			};
		})
		.filter(
			(row: ProvinceRecord | null): row is ProvinceRecord => row !== null,
		);
};

export const enrichRecords = (
	records: ProvinceRecord[],
): EnrichedProvinceRecord[] =>
	records
		.map((record) => {
			const totalFacilities =
				record.hospitalGeneral +
				record.hospitalSpecial +
				record.puskesmasInpatient +
				record.puskesmasOutpatient;

			const facilitiesPer100k =
				(totalFacilities / record.populationThousands) * 100;
			const puskesmasShare =
				((record.puskesmasInpatient + record.puskesmasOutpatient) /
					totalFacilities) *
				100;
			const populationPerFacility =
				totalFacilities > 0
					? record.populationThousands / totalFacilities
					: 0;
			const ratioLabel = formatDecimal.format(
				(totalFacilities / record.populationThousands) * 100,
			);

			return {
				...record,
				totalFacilities,
				facilitiesPer100k,
				populationPerFacility,
				puskesmasShare,
				ratioLabel,
			};
		})
		.sort(
			(left, right) =>
				right.totalFacilities - left.totalFacilities ||
				right.facilitiesPer100k - left.facilitiesPer100k,
		);

export const buildOverview = (
	enrichedRecords: EnrichedProvinceRecord[],
): OverviewStats => {
	const totalFacilities = enrichedRecords.reduce(
		(sum, record) => sum + record.totalFacilities,
		0,
	);
	const totalPopulation = enrichedRecords.reduce(
		(sum, record) => sum + record.populationThousands,
		0,
	);
	const avgFacilitiesPer100k =
		totalPopulation > 0 ? (totalFacilities / totalPopulation) * 100 : 0;
	const topDensity = enrichedRecords.reduce<
		EnrichedProvinceRecord | undefined
	>((currentBest, record) => {
		if (!currentBest) {
			return record;
		}

		return record.facilitiesPer100k > currentBest.facilitiesPer100k
			? record
			: currentBest;
	}, undefined);
	const topPopulation = [...enrichedRecords].sort(
		(left, right) => right.populationThousands - left.populationThousands,
	)[0];
	const lowestDensity = [...enrichedRecords].sort(
		(left, right) => left.facilitiesPer100k - right.facilitiesPer100k,
	)[0];

	return {
		totalFacilities,
		totalPopulation,
		avgFacilitiesPer100k,
		topDensity,
		topPopulation,
		lowestDensity,
	};
};

export const getRatioThresholds = (
	enrichedRecords: EnrichedProvinceRecord[],
): RatioThresholds => {
	const values = enrichedRecords
		.map((record) => record.facilitiesPer100k)
		.filter((value) => Number.isFinite(value))
		.sort((left, right) => left - right);

	if (values.length === 0) {
		return { low: 0, high: 0 };
	}

	const lowIndex = Math.floor(values.length * 0.33);
	const highIndex = Math.floor(values.length * 0.66);

	return {
		low: values[lowIndex] ?? values[0],
		high: values[highIndex] ?? values[values.length - 1],
	};
};

export const getRatioLevel = (
	value: number,
	thresholds: RatioThresholds,
): RatioLevel => {
	if (value <= thresholds.low) {
		return "low";
	}

	if (value <= thresholds.high) {
		return "mid";
	}

	return "high";
};
