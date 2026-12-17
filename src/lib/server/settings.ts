import {
	SETTINGS_SCHEMA_VERSION,
	settingsFileSchema,
	type SettingsFile
} from '../schemas/settings';
import { settingsPath } from './storage/paths';
import { JsonStore } from './storage/store';

const store = new JsonStore('settings', settingsFileSchema, SETTINGS_SCHEMA_VERSION);

const initial = (): SettingsFile =>
	settingsFileSchema.parse({ schemaVersion: SETTINGS_SCHEMA_VERSION });

export async function getSettings(): Promise<SettingsFile> {
	return (await store.read(settingsPath())) ?? initial();
}

export async function updateSettings<R>(change: (settings: SettingsFile) => R): Promise<R> {
	const { result } = await store.update(settingsPath(), initial, change);
	return result;
}
