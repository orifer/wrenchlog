/**
 * What a Wrenchlog file may leave out, for handing a vehicle to a new owner
 * without the seller's private things. The stored vehicle is never changed:
 * the export gets a filtered copy, which still imports as it is.
 */

import type { VehicleFile } from '../schemas/vehicle';

export const EXPORT_PARTS = ['costs', 'tools', 'notes', 'attachments', 'documents'] as const;
export type ExportPart = (typeof EXPORT_PARTS)[number];

/**
 * The parts to leave out, from the export's address. The export page sends
 * `picked` with an `include` for each ticked box, so an unticked box leaves
 * its part out. Without `picked` everything goes in, as a plain link always
 * did; `documents=0` still leaves the manuals out.
 */
export function leftOutParts(params: URLSearchParams): Set<ExportPart> {
	const out = new Set<ExportPart>();
	if (params.has('picked')) {
		const included = new Set(params.getAll('include'));
		for (const part of EXPORT_PARTS) if (!included.has(part)) out.add(part);
	}
	if (params.get('documents') === '0') out.add('documents');
	return out;
}

/** A copy of the vehicle without the parts left out. */
export function withoutParts(file: VehicleFile, out: Set<ExportPart>): VehicleFile {
	const copy = structuredClone(file);
	if (out.has('costs')) {
		// Insurance, tax and the like; what services cost; prices; the budget.
		copy.costs = [];
		for (const s of copy.services) delete s.cost;
		for (const p of copy.parts) delete p.price;
		for (const t of copy.tools) delete t.price;
		delete copy.vehicle.maintenanceBudget;
		delete copy.vehicle.workshopPrice;
	}
	if (out.has('tools')) copy.tools = [];
	if (out.has('notes')) {
		// The owner's notes. The notebook (how-tos) stays: it's about the vehicle.
		copy.vehicle.notes = '';
		for (const list of [copy.services, copy.parts, copy.tools, copy.costs, copy.tyres])
			for (const item of list) item.notes = '';
		for (const t of copy.tyres) for (const r of t.tread) delete r.note;
		for (const b of copy.batteries) {
			b.notes = '';
			for (const r of b.readings) delete r.note;
		}
		for (const r of copy.odometer) delete r.note;
	}
	if (out.has('attachments')) for (const s of copy.services) s.attachments = [];
	// Manuals left out keep their description here; the import drops it, and
	// their manual page blocks say the document is missing.
	return copy;
}
