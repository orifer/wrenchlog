/**
 * Parts: what each job needs, grouped like the schedule, and the parts and
 * their estimated total on a task.
 */

import type { Part, Task, Tool, VehicleFile } from '../schemas/vehicle';

export interface PartGroup {
	/** The task group's id; null for parts not linked to a grouped task. */
	id: string | null;
	name: string;
	parts: Part[];
}

/** Tasks in the schedule's order: by group order, then task order; ungrouped last. */
function scheduleOrder(file: VehicleFile): Task[] {
	const groupOrder = new Map(file.groups.map((g) => [g.id, g.order]));
	const rank = (t: Task) => groupOrder.get(t.groupId ?? '') ?? Number.MAX_SAFE_INTEGER;
	return [...file.tasks].sort((a, b) => rank(a) - rank(b) || a.order - b.order);
}

/** A part's first linked task, in the schedule's order. */
export function firstTask(file: VehicleFile, part: Part): Task | undefined {
	return scheduleOrder(file).find((t) => part.taskIds.includes(t.id));
}

/**
 * Parts under the group of their first linked task, in the schedule's order.
 * Parts on ungrouped tasks come under Other, parts on no task last.
 */
export function partsByGroup(file: VehicleFile): PartGroup[] {
	const tasks = scheduleOrder(file);
	const position = new Map(tasks.map((t, i) => [t.id, i]));
	const known = new Set(file.groups.map((g) => g.id));
	const place = (part: Part) => {
		const task = tasks.find((t) => part.taskIds.includes(t.id));
		if (!task) return { key: 'none', at: Number.MAX_SAFE_INTEGER };
		const group = task.groupId && known.has(task.groupId) ? task.groupId : 'other';
		return { key: group, at: position.get(task.id) ?? 0 };
	};
	const placed = file.parts
		.map((part) => ({ part, ...place(part) }))
		.sort((a, b) => a.at - b.at || a.part.name.localeCompare(b.part.name));

	const groups: PartGroup[] = [...file.groups]
		.sort((a, b) => a.order - b.order)
		.map((g) => ({ id: g.id, name: g.name, parts: [] as Part[] }));
	const other: PartGroup = { id: null, name: 'Other', parts: [] };
	const none: PartGroup = { id: null, name: 'Not linked to a task', parts: [] };
	for (const p of placed) {
		if (p.key === 'none') none.parts.push(p.part);
		else if (p.key === 'other') other.parts.push(p.part);
		else groups.find((g) => g.id === p.key)!.parts.push(p.part);
	}
	return [...groups, other, none].filter((g) => g.parts.length);
}

export interface TaskParts {
	parts: Part[];
	/** The sum of the prices that are known. */
	total: number;
	/** How many parts have no price. */
	unpriced: number;
}

/** The parts a task needs, by name, and what they cost together. */
export function taskParts(file: VehicleFile, taskId: string): TaskParts {
	const parts = file.parts
		.filter((p) => p.taskIds.includes(taskId))
		.sort((a, b) => a.name.localeCompare(b.name));
	return {
		parts,
		total: parts.reduce((sum, p) => sum + (p.price ?? 0), 0),
		unpriced: parts.filter((p) => p.price === undefined).length
	};
}

export interface ShoppingList {
	parts: Part[];
	/** Tools still on the wishlist. */
	tools: Tool[];
	/** The known prices added up. */
	total: number;
	/** Items without a price, left out of the total. */
	unpriced: number;
}

/**
 * What a job needs that may have to be bought: the parts of the tasks and the
 * wishlist tools they use. A part or tool shared by two tasks comes once.
 */
export function shoppingList(
	file: Pick<VehicleFile, 'parts' | 'tools'>,
	taskIds: readonly string[]
): ShoppingList {
	const wanted = (item: { taskIds: string[] }) => item.taskIds.some((id) => taskIds.includes(id));
	const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);
	const parts = file.parts.filter(wanted).sort(byName);
	const tools = file.tools.filter((t) => !t.owned && wanted(t)).sort(byName);
	const items = [...parts, ...tools];
	return {
		parts,
		tools,
		total: items.reduce((sum, i) => sum + (i.price ?? 0), 0),
		unpriced: items.filter((i) => i.price === undefined).length
	};
}

/** A shop's short name from a link: "shop.example" for https://www.shop.example/oil. */
export function shopName(url: string): string {
	try {
		return new URL(url).hostname.replace(/^www\./, '');
	} catch {
		return url;
	}
}

/** Everything about a part that search looks at. */
export function partText(part: Part): string {
	return [part.name, ...part.partNumbers, part.notes].join('\n');
}
