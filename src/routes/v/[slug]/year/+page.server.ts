import { yearReview } from '#lib/domain/year.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent, url }) => {
	const { file, today, overview } = await parent();
	const current = Number(today.slice(0, 4));
	const asked = Number(url.searchParams.get('year'));
	const first = yearReview(file, current, today, overview.items);
	const year = first.years.includes(asked) ? asked : current;
	return { review: year === current ? first : yearReview(file, year, today, overview.items) };
};
