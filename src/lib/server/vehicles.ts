import { randomUUID } from 'node:crypto';
import { mkdir, readdir, rm } from 'node:fs/promises';
import {
	VEHICLE_SCHEMA_VERSION,
	vehicleFileSchema,
	type Vehicle,
	type VehicleFile
} from '../schemas/vehicle';
import { exists, StorageError, withLock } from './storage/files';
import { isSlug, slugify, vehicleDir, vehicleFilePath, vehiclesDir } from './storage/paths';
import { JsonStore } from './storage/store';

const store = new JsonStore('vehicle', vehicleFileSchema, VEHICLE_SCHEMA_VERSION);

export interface StoredVehicle {
	slug: string;
	file: VehicleFile;
}

export interface BrokenVehicle {
	slug: string;
	error: string;
}

export function newId(): string {
	return randomUUID();
}

/** Every vehicle folder. Folders whose file can't be read are reported, not hidden. */
export async function listVehicles(): Promise<{
	vehicles: StoredVehicle[];
	broken: BrokenVehicle[];
}> {
	const vehicles: StoredVehicle[] = [];
	const broken: BrokenVehicle[] = [];
	let entries: string[] = [];
	try {
		entries = (await readdir(vehiclesDir(), { withFileTypes: true }))
			.filter((e) => e.isDirectory() && isSlug(e.name))
			.map((e) => e.name);
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
	}
	for (const slug of entries.sort()) {
		try {
			const file = await store.read(vehicleFilePath(slug));
			if (file) vehicles.push({ slug, file });
		} catch (error) {
			broken.push({ slug, error: error instanceof StorageError ? error.message : String(error) });
		}
	}
	vehicles.sort((a, b) => a.file.vehicle.name.localeCompare(b.file.vehicle.name));
	return { vehicles, broken };
}

export async function getVehicle(slug: string): Promise<VehicleFile | undefined> {
	if (!isSlug(slug)) return undefined;
	return store.read(vehicleFilePath(slug));
}

/** Creates a vehicle folder with a name-based, unique folder name. Returns the folder name. */
export async function createVehicle(file: VehicleFile): Promise<string> {
	return withLock('vehicles-dir', async () => {
		const base = slugify(file.vehicle.name);
		let slug = base;
		for (let n = 2; await exists(vehicleDir(slug)); n++) slug = `${base}-${n}`;
		await mkdir(vehicleDir(slug), { recursive: true });
		await store.write(vehicleFilePath(slug), file);
		return slug;
	});
}

/** Changes a vehicle's file as one locked step. Throws if the vehicle doesn't exist. */
export async function updateVehicle<R>(
	slug: string,
	change: (file: VehicleFile) => R | Promise<R>
): Promise<R> {
	if (!isSlug(slug)) throw new Error('Vehicle not found');
	const path = vehicleFilePath(slug);
	const { result } = await store.update(
		path,
		() => {
			throw new Error('Vehicle not found');
		},
		async (file) => {
			const result = await change(file);
			file.vehicle.updatedAt = new Date().toISOString();
			return result;
		}
	);
	return result;
}

export async function deleteVehicle(slug: string): Promise<void> {
	if (!isSlug(slug)) throw new Error('Vehicle not found');
	await withLock(vehicleFilePath(slug), () =>
		rm(vehicleDir(slug), { recursive: true, force: true })
	);
}

export function emptyVehicleFile(
	vehicle: Omit<Vehicle, 'id' | 'createdAt' | 'updatedAt'>
): VehicleFile {
	const now = new Date().toISOString();
	return vehicleFileSchema.parse({
		schemaVersion: VEHICLE_SCHEMA_VERSION,
		vehicle: { ...vehicle, id: newId(), createdAt: now, updatedAt: now },
		odometer: [],
		groups: [],
		tasks: [],
		services: []
	});
}
