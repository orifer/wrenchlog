import { overview } from '#lib/domain/overview.js';
import { rememberVehicle } from '#lib/server/last-vehicle.js';
import { getSettings } from '#lib/server/settings.js';
import { requireVehicle, todayHere } from '#lib/server/vehicle-page.js';
import type { LayoutServerLoad } from './$types';

/** Every vehicle screen gets the vehicle and its worked-out schedule. */
export const load: LayoutServerLoad = async ({ params, url, cookies, request, isDataRequest }) => {
	// Reading the URL makes this run again on every navigation, so moving between
	// screens shows changes made on another device.
	void url.pathname;
	const [file, settings] = await Promise.all([requireVehicle(params.slug), getSettings()]);
	// For the home-screen shortcuts (Update km, Log service). Only a page the browser
	// asked for in full: a request for data alone can be a preload, made when the pointer
	// only rests on a link. The page remembers itself once it is shown (+layout.svelte).
	if (!isDataRequest) rememberVehicle(cookies, request, params.slug, file);
	const today = todayHere();
	return {
		slug: params.slug,
		file,
		today,
		currency: settings.currency,
		units: settings.units,
		overview: overview(file, settings.schedule, today)
	};
};
