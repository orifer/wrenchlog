/** Tools: what's in the garage, the wishlist, and the tools a task needs. */

import type { Tool, VehicleFile } from '../schemas/vehicle';

const byName = (a: Tool, b: Tool) => a.name.localeCompare(b.name);

export interface ToolLists {
	wishlist: Tool[];
	owned: Tool[];
	/** What the wishlist adds up to, from the prices that are known. */
	toBuy: number;
}

/** The wishlist and the tools you have, each by name. */
export function toolLists(file: VehicleFile): ToolLists {
	const wishlist = file.tools.filter((t) => !t.owned).sort(byName);
	return {
		wishlist,
		owned: file.tools.filter((t) => t.owned).sort(byName),
		toBuy: wishlist.reduce((sum, t) => sum + (t.price ?? 0), 0)
	};
}

/** The tools a task needs: the ones still to buy first, then by name. */
export function taskTools(file: VehicleFile, taskId: string): Tool[] {
	return file.tools
		.filter((t) => t.taskIds.includes(taskId))
		.sort((a, b) => Number(a.owned) - Number(b.owned) || byName(a, b));
}

/** Everything about a tool that search looks at. */
export function toolText(tool: Tool): string {
	return [tool.name, tool.notes].join('\n');
}
