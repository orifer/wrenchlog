import { costYears, yearCosts } from '#lib/domain/costs.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent, url }) => {
	const { file, today } = await parent();
	const years = costYears(file, today);
	const asked = Number(url.searchParams.get('year'));
	const year = years.includes(asked) ? asked : years[years.length - 1];
	return { years, costs: yearCosts(file, year, today) };
};
