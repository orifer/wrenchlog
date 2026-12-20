import {
	SETTINGS_SCHEMA_VERSION,
	settingsFileSchema,
	type SettingsFile
} from '../schemas/settings';
import { setFormat } from '../format';
import { settingsPath } from './storage/paths';
import { JsonStore } from './storage/store';

const store = new JsonStore('settings', settingsFileSchema, SETTINGS_SCHEMA_VERSION);

const initial = (): SettingsFile =>
	settingsFileSchema.parse({ schemaVersion: SETTINGS_SCHEMA_VERSION });

/**
 * Reads the settings. The number and date format is applied here, as every
 * page and the push timer read the settings before they write anything.
 */
export async function getSettings(): Promise<SettingsFile> {
	const settings = (await store.read(settingsPath())) ?? initial();
	setFormat(settings.format);
	return settings;
}

export async function updateSettings<R>(change: (settings: SettingsFile) => R): Promise<R> {
	const { value, result } = await store.update(settingsPath(), initial, change);
	setFormat(value.format);
	return result;
}
