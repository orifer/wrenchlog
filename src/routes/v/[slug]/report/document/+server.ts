import { overview } from '#lib/domain/overview.js';
import { buildReport, reportFileName } from '#lib/report.js';
import { contentDisposition } from '#lib/server/download.js';
import { getSettings } from '#lib/server/settings.js';
import { requireVehicle, todayHere } from '#lib/server/vehicle-page.js';
import type { RequestHandler } from './$types';

/** The service history report as one HTML page; ?download=1 saves it as a file. */
export const GET: RequestHandler = async ({ params, url }) => {
	const [file, settings] = await Promise.all([requireVehicle(params.slug), getSettings()]);
	const today = todayHere();
	const on = (name: string) => url.searchParams.get(name) === 'on';
	const html = buildReport({
		file,
		overview: overview(file, settings.schedule, today),
		today,
		units: settings.units,
		currency: settings.currency,
		options: {
			costs: on('costs'),
			notes: on('notes'),
			fullVin: on('vin'),
			odometer: on('odometer')
		}
	});
	const disposition = url.searchParams.get('download')
		? contentDisposition('attachment', reportFileName(params.slug, today))
		: 'inline';
	return new Response(html, {
		headers: {
			'content-type': 'text/html; charset=utf-8',
			'content-disposition': disposition,
			'cache-control': 'no-store',
			// No scripts, no outside requests: the page needs neither.
			'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'"
		}
	});
};
