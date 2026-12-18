/**
 * Wrenchlog files: one vehicle with its whole history, to move it to another
 * installation or hand it to a new owner. The vehicle part is the stored
 * vehicle file, so the same conversions bring older exports up to date.
 */

import { VEHICLE_SCHEMA_VERSION, vehicleFileSchema, type VehicleFile } from '../schemas/vehicle';
import { convert } from './storage/conversions';
import { newId } from './vehicles';

export const EXPORT_FORMAT = 'wrenchlog-vehicle';
/** The wrapper's own version; the vehicle inside carries its schema version. */
export const EXPORT_VERSION = 1;
/** Imports larger than this are refused before reading. */
export const MAX_IMPORT_BYTES = 10 * 1024 * 1024;

export interface VehicleExport {
	format: typeof EXPORT_FORMAT;
	formatVersion: number;
	exportedAt: string;
	appVersion: string;
	vehicle: VehicleFile;
}

export class ImportError extends Error {}

export function exportVehicle(file: VehicleFile, appVersion: string): VehicleExport {
	return {
		format: EXPORT_FORMAT,
		formatVersion: EXPORT_VERSION,
		exportedAt: new Date().toISOString(),
		appVersion,
		vehicle: file
	};
}

function isObject(value: unknown): value is Record<string, unknown> {
	return !!value && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Reads a Wrenchlog file into a vehicle ready to store as a new one: checked
 * against the schema, references tidied, with a fresh id. Throws ImportError
 * with a message for the person importing.
 */
export function readImport(text: string): VehicleFile {
	let data: unknown;
	try {
		data = JSON.parse(text);
	} catch {
		throw new ImportError("This isn't a Wrenchlog file: it can't be read as JSON.");
	}
	if (!isObject(data) || data.format !== EXPORT_FORMAT) {
		throw new ImportError("This isn't a Wrenchlog vehicle file.");
	}
	if (typeof data.formatVersion !== 'number' || data.formatVersion > EXPORT_VERSION) {
		throw new ImportError(
			'This file was made by a newer version of Wrenchlog. Update this installation, then import it again.'
		);
	}
	if (!isObject(data.vehicle)) throw new ImportError('The file has no vehicle in it.');

	let converted: Record<string, unknown>;
	try {
		converted = convert('vehicle', data.vehicle, VEHICLE_SCHEMA_VERSION).data;
	} catch (error) {
		const newer = (error as Error).message.includes('newer version');
		throw new ImportError(
			newer
				? 'This file was made by a newer version of Wrenchlog. Update this installation, then import it again.'
				: `The vehicle in the file can't be read: ${(error as Error).message}.`
		);
	}

	const parsed = vehicleFileSchema.safeParse(converted);
	if (!parsed.success) {
		const issue = parsed.error.issues[0];
		const where = issue.path.join('.');
		throw new ImportError(
			`The file doesn't match the Wrenchlog format${where ? ` at ${where}` : ''}: ${issue.message}.`
		);
	}
	const file = parsed.data;

	for (const [name, list] of [
		['groups', file.groups],
		['tasks', file.tasks],
		['service records', file.services],
		['odometer readings', file.odometer],
		['notebook sections', file.sections],
		['notebook blocks', file.blocks]
	] as const) {
		const ids = new Set(list.map((item) => item.id));
		if (ids.size !== list.length) {
			throw new ImportError(`The file has ${name} that share an id, so it can't be imported.`);
		}
	}

	// Tidy references the file may get wrong: they'd hide tasks or count nothing.
	const groupIds = new Set(file.groups.map((g) => g.id));
	const taskIds = new Set(file.tasks.map((t) => t.id));
	for (const task of file.tasks) {
		if (task.groupId !== null && !groupIds.has(task.groupId)) task.groupId = null;
	}
	for (const record of file.services) {
		record.taskIds = record.taskIds.filter((id) => taskIds.has(id));
	}

	// The file doesn't carry images or PDFs (yet), so blocks can't show them.
	// Manual page blocks stay: without their document they show as text.
	file.images = [];
	file.documents = [];
	file.blocks = file.blocks.filter((b) => b.type !== 'image');
	const sectionIds = new Set(file.sections.map((s) => s.id));
	for (const block of file.blocks) {
		if (block.sectionId !== null && !sectionIds.has(block.sectionId)) block.sectionId = null;
		block.taskIds = block.taskIds.filter((id) => taskIds.has(id));
		if (block.source) delete block.source;
		if (block.type === 'steps') for (const step of block.steps) step.imageIds = [];
	}

	const now = new Date().toISOString();
	file.vehicle = { ...file.vehicle, id: newId(), status: 'active', updatedAt: now };
	return file;
}
