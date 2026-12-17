import { exportVehicle } from '#lib/server/transfer.js';
import { requireVehicle, todayHere } from '#lib/server/vehicle-page.js';
import { APP_VERSION } from '#lib/version.js';
import type { RequestHandler } from './$types';

/** Downloads the vehicle as a Wrenchlog file. */
export const GET: RequestHandler = async ({ params }) => {
	const file = await requireVehicle(params.slug);
	const body = JSON.stringify(exportVehicle(file, APP_VERSION), null, '\t');
	const name = `${params.slug}-${todayHere()}.wrenchlog.json`;
	return new Response(body, {
		headers: {
			'content-type': 'application/json; charset=utf-8',
			'content-disposition': `attachment; filename="${name}"`,
			'cache-control': 'no-store'
		}
	});
};
