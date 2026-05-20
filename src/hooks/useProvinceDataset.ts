import { useMemo } from "react";
import {
	buildOverview,
	enrichRecords,
	getRatioThresholds,
	parseCsv,
	type EnrichedProvinceRecord,
	type OverviewStats,
	type ProvinceRecord,
	type RatioThresholds,
} from "../data/provinceData";

type ProvinceDataset = {
	records: ProvinceRecord[];
	filteredRecords: ProvinceRecord[];
	enrichedRecords: EnrichedProvinceRecord[];
	overview: OverviewStats;
	ratioThresholds: RatioThresholds;
};

export const useProvinceDataset = (
	csvText: string,
	query: string,
): ProvinceDataset => {
	const records = useMemo(() => parseCsv(csvText), [csvText]);

	const filteredRecords = useMemo(() => {
		const normalizedQuery = query.trim().toLowerCase();

		return normalizedQuery
			? records.filter((record) =>
					record.province.toLowerCase().includes(normalizedQuery),
				)
			: records;
	}, [query, records]);

	const enrichedRecords = useMemo(
		() => enrichRecords(filteredRecords),
		[filteredRecords],
	);

	const overview = useMemo(
		() => buildOverview(enrichedRecords),
		[enrichedRecords],
	);

	const ratioThresholds = useMemo(
		() => getRatioThresholds(enrichedRecords),
		[enrichedRecords],
	);

	return {
		records,
		filteredRecords,
		enrichedRecords,
		overview,
		ratioThresholds,
	};
};
