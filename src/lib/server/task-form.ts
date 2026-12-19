/** Reads the create and edit task forms. */

import { inTheFuture } from '../domain/dates';
import type { Task, TaskGroup, VehicleFile } from '../schemas/vehicle';
import type { readForm } from './form';
import { newId } from './vehicles';
import { distanceInput, type DistanceUnit } from '../units';

type Form = ReturnType<typeof readForm>;

export const NEW_GROUP = '__new';

export interface TaskFields {
	name: string;
	/** An existing group's id, NEW_GROUP, or null for none. */
	group: string | null;
	newGroupName?: string;
	intervalKm?: number;
	intervalMonths?: number;
	baseline: Task['baseline'];
	notes: string;
	active: boolean;
}

export function readTaskFields(f: Form, today: string, withActive: boolean): TaskFields {
	const group = f.text('group', { label: 'the group', max: 64 }) ?? null;
	const fields: TaskFields = {
		name: f.text('name', { label: 'a name', required: true, max: 120 }) ?? '',
		group,
		newGroupName:
			group === NEW_GROUP
				? f.text('newGroup', { label: 'a name for the new group', required: true, max: 80 })
				: undefined,
		intervalKm: f.km('intervalKm', { label: 'the km interval', min: 1, max: 1_000_000 }),
		intervalMonths: f.whole('intervalMonths', { label: 'the time interval', min: 1, max: 600 }),
		baseline: {
			date: f.date('baselineDate', { label: 'the date' }),
			km: f.km('baselineKm', { label: 'the odometer', max: 10_000_000 })
		},
		notes: f.text('notes', { label: 'notes', max: 5000 }) ?? '',
		active: withActive ? f.bool('active') : true
	};
	if (fields.baseline.date && inTheFuture(fields.baseline.date, today)) {
		f.fail('baselineDate', "The date can't be in the future");
	}
	return fields;
}

/** Resolves the chosen group, creating a new one when asked. Returns the group id or null. */
export function applyGroup(file: VehicleFile, fields: TaskFields): string | null {
	if (fields.group === NEW_GROUP && fields.newGroupName) {
		const existing = file.groups.find(
			(g) => g.name.toLowerCase() === fields.newGroupName!.toLowerCase()
		);
		if (existing) return existing.id;
		const group: TaskGroup = {
			id: newId(),
			name: fields.newGroupName,
			order: Math.max(-1, ...file.groups.map((g) => g.order)) + 1
		};
		file.groups.push(group);
		return group.id;
	}
	if (fields.group && file.groups.some((g) => g.id === fields.group)) return fields.group;
	return null;
}

/** Copies the form's fields onto a task. */
export function applyTask(task: Task, fields: TaskFields, groupId: string | null): void {
	task.name = fields.name;
	task.groupId = groupId;
	task.intervalKm = fields.intervalKm;
	task.intervalMonths = fields.intervalMonths;
	task.baseline = {
		...(fields.baseline.date ? { date: fields.baseline.date } : {}),
		...(fields.baseline.km !== undefined ? { km: fields.baseline.km } : {})
	};
	task.notes = fields.notes;
	task.active = fields.active;
}

/** Removes a task. Service records keep its name in their title; parts and tools lose the link. */
export function removeTask(file: VehicleFile, taskId: string): void {
	const task = file.tasks.find((t) => t.id === taskId);
	if (!task) return;
	for (const record of file.services) {
		if (!record.taskIds.includes(taskId)) continue;
		record.taskIds = record.taskIds.filter((id) => id !== taskId);
		if (!record.title) {
			const names = [
				task.name,
				...record.taskIds.map((id) => file.tasks.find((t) => t.id === id)?.name)
			]
				.filter(Boolean)
				.join(', ');
			record.title = names.slice(0, 160);
		}
	}
	for (const part of file.parts) part.taskIds = part.taskIds.filter((id) => id !== taskId);
	for (const tool of file.tools) tool.taskIds = tool.taskIds.filter((id) => id !== taskId);
	file.tasks = file.tasks.filter((t) => t.id !== taskId);
}

/** The form's starting values for an existing task. */
export function taskValues(task: Task, unit: DistanceUnit = 'km'): Record<string, string> {
	const s = (x: string | number | undefined) => (x === undefined ? '' : String(x));
	return {
		name: task.name,
		group: task.groupId ?? '',
		intervalKm: distanceInput(task.intervalKm, unit),
		intervalMonths: s(task.intervalMonths),
		baselineDate: s(task.baseline.date),
		baselineKm: distanceInput(task.baseline.km, unit),
		notes: task.notes,
		active: task.active ? 'on' : ''
	};
}
