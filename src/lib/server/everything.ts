/**
 * "Download everything": one zip with a Wrenchlog file for every vehicle,
 * archived ones too, the app's settings without the password, and a note
 * saying how to bring it all back. Logins and push subscriptions stay out:
 * they belong to this installation.
 */

import type { SettingsFile } from '../schemas/settings';
import { getSettings } from './settings';
import { exportPieces, exportSources } from './transfer-stream';
import { listVehicles } from './vehicles';
import type { ZipEntry } from './zip';

/** The settings worth keeping: everything but the password's hash. */
export function shareableSettings(settings: SettingsFile): Omit<SettingsFile, 'passwordHash'> {
	// eslint-disable-next-line @typescript-eslint/no-unused-vars
	const { passwordHash, ...rest } = settings;
	return rest;
}

export function readme(
	appVersion: string,
	today: string,
	vehicles: { slug: string; name: string; archived: boolean }[],
	broken: string[]
): string {
	const lines = [
		`Wrenchlog: everything, downloaded on ${today} (Wrenchlog ${appVersion})`,
		'',
		'vehicles/  one Wrenchlog file per vehicle, with its pictures, manuals,',
		'           receipts and photos inside it',
		'settings.json  units, currency and reminder settings, without the password',
		'',
		'To bring a vehicle back, in this or another Wrenchlog:',
		'Garage > Add vehicle > Import a Wrenchlog file, and choose its file from',
		'the vehicles folder (unzip this file first). Vehicles come back active,',
		'even those that were archived. Set units, currency and reminders again in',
		'Settings; settings.json shows what they were.',
		'',
		`Vehicles (${vehicles.length}):`,
		...vehicles.map(
			(v) => `  vehicles/${v.slug}.wrenchlog.json  ${v.name}${v.archived ? ' (archived)' : ''}`
		)
	];
	if (broken.length)
		lines.push(
			'',
			"Vehicles that couldn't be read, so they're not in here. Copy their folders",
			'from the data folder by hand:',
			...broken.map((slug) => `  vehicles/${slug}`)
		);
	return lines.join('\r\n') + '\r\n';
}

export async function* everythingEntries(
	appVersion: string,
	today: string
): AsyncGenerator<ZipEntry> {
	const { vehicles, broken } = await listVehicles();
	const settings = shareableSettings(await getSettings());
	yield {
		name: 'README.txt',
		content: () => [
			readme(
				appVersion,
				today,
				vehicles.map((v) => ({
					slug: v.slug,
					name: v.file.vehicle.name,
					archived: v.file.vehicle.status === 'archived'
				})),
				broken.map((b) => b.slug)
			)
		]
	};
	yield { name: 'settings.json', content: () => [JSON.stringify(settings, null, '\t') + '\n'] };
	for (const { slug, file } of vehicles) {
		const { images, documents, attachments } = exportSources(slug, file);
		yield {
			name: `vehicles/${slug}.wrenchlog.json`,
			content: () => exportPieces(file, appVersion, images, documents, attachments)
		};
	}
}
