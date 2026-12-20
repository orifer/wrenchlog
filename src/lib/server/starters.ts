/**
 * Generic starter schedules, one for a motorcycle and one for a car. They're
 * ordinary packs, offered from "No tasks yet" through the pack preview, so
 * every task can be taken, linked to one of yours or left out.
 */

import car from './starters/car.wrenchlog-pack.json?raw';
import motorcycle from './starters/motorcycle.wrenchlog-pack.json?raw';

export const STARTERS = { motorcycle, car } as const;
export type StarterKind = keyof typeof STARTERS;

export function isStarter(kind: string): kind is StarterKind {
	return Object.hasOwn(STARTERS, kind);
}
