/**
 * Conversions between stored formats. When a schema version is bumped, add a
 * function here that turns the previous version into the new one. Files are
 * converted when they're read, after keeping one copy of the old file.
 */

type Conversion = (data: Record<string, unknown>) => Record<string, unknown>;

/** conversions[kind][n] converts version n to n + 1. */
export const conversions: Record<
	'settings' | 'vehicle' | 'sessions' | 'push',
	Record<number, Conversion>
> = {
	settings: {},
	vehicle: {
		// 1 → 2: the notebook. Links between tasks and blocks are stored on the
		// block only, so tasks lose their (always empty) blockIds.
		1: (data) => ({
			...data,
			tasks: Array.isArray(data.tasks)
				? data.tasks.map((task: unknown) => {
						if (!task || typeof task !== 'object') return task;
						// eslint-disable-next-line @typescript-eslint/no-unused-vars
						const { blockIds, ...rest } = task as Record<string, unknown>;
						return rest;
					})
				: data.tasks,
			sections: [],
			blocks: [],
			documents: [],
			images: []
		}),
		// 2 → 3: costs.
		2: (data) => ({ ...data, costs: [] }),
		// 3 → 4: parts.
		3: (data) => ({ ...data, parts: [] }),
		// 4 → 5: tools and the wishlist.
		4: (data) => ({ ...data, tools: [] }),
		// 5 → 6: tyres and batteries.
		5: (data) => ({ ...data, tyres: [], batteries: [] }),
		// 6 → 7: receipts and photos on service records. A record without
		// `attachments` has none, which the schema fills in.
		6: (data) => data,
		// 7 → 8: battery type, tyre tread readings, a laid-up date and cost
		// reminders. Each
		// new field has a default in the schema, or is optional, and keeps
		// what the app did before.
		7: (data) => data,
		// 8 → 9: a colour per vehicle. It is optional: a vehicle without one
		// keeps the neutral tile.
		8: (data) => data
	},
	sessions: {},
	push: {}
};

export function storedVersion(data: unknown): number | undefined {
	if (data && typeof data === 'object' && 'schemaVersion' in data) {
		const v = data.schemaVersion;
		return typeof v === 'number' && Number.isInteger(v) ? v : undefined;
	}
	return undefined;
}

/** Converts `data` step by step up to `target`. Throws if a step is missing or the file is newer. */
export function convert(
	kind: keyof typeof conversions,
	data: Record<string, unknown>,
	target: number
): { data: Record<string, unknown>; converted: boolean } {
	let version = storedVersion(data);
	if (version === undefined) throw new Error('The file has no schema version');
	if (version > target) {
		throw new Error(
			`The file was written by a newer version of Wrenchlog (format ${version}, this version reads ${target})`
		);
	}
	let current = data;
	const converted = version < target;
	while (version < target) {
		const step = conversions[kind][version];
		if (!step) throw new Error(`No conversion from format ${version}`);
		current = { ...step(current), schemaVersion: version + 1 };
		version++;
	}
	return { data: current, converted };
}
