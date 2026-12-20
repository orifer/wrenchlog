/**
 * Which push messages to send: one per vehicle, when a task becomes due soon
 * or overdue, or a cost with a reminder comes up. Each task is remembered by
 * its status and due point, so it isn't sent again until it's done (a new due
 * point) or becomes overdue; each cost by the day it comes up.
 */

import type { ScheduleSettings } from '../schemas/settings.js';
import type { VehicleFile } from '../schemas/vehicle.js';
import { formatMoney, formatWhen } from '../format.js';
import { statusLine } from '../status.js';
import type { DistanceUnit } from '../units.js';
import { reminderDue } from './costs.js';
import { overview } from './overview.js';

export interface AlertMessage {
	slug: string;
	title: string;
	body: string;
	/** Where tapping the notification goes. */
	url: string;
	/** Markers to remember once the message is delivered. */
	markers: Record<string, string>;
}

/** Lines in one message, at most; the rest becomes "and N more". */
const MAX_LINES = 4;

export function planAlerts(
	vehicles: { slug: string; file: VehicleFile }[],
	settings: ScheduleSettings,
	today: string,
	unit: DistanceUnit,
	sent: Record<string, string>,
	currency = 'EUR'
): { messages: AlertMessage[]; keep: Record<string, string> } {
	const messages: AlertMessage[] = [];
	const keep: Record<string, string> = {};

	for (const { slug, file } of vehicles) {
		if (file.vehicle.status !== 'active') continue;
		const o = overview(file, settings, today);
		const fresh: { line: string; overdue: boolean }[] = [];
		const markers: Record<string, string> = {};
		for (const { task, schedule } of o.items) {
			if (schedule.status !== 'overdue' && schedule.status !== 'soon') continue;
			const key = `${slug}/${task.id}`;
			const marker = `${schedule.status}:${schedule.nextKm ?? ''}:${schedule.nextDate ?? ''}`;
			if (sent[key] === marker) {
				keep[key] = marker;
				continue;
			}
			markers[key] = marker;
			fresh.push({
				line: `${task.name}: ${lowerFirst(statusLine(schedule, today, unit))}`,
				overdue: schedule.status === 'overdue'
			});
		}
		// Costs with a reminder, once for each day they come up.
		const payments: string[] = [];
		for (const cost of file.costs) {
			const day = reminderDue(cost, today);
			if (!day) continue;
			const key = `${slug}/cost:${cost.id}`;
			if (sent[key] === day) {
				keep[key] = day;
				continue;
			}
			markers[key] = day;
			payments.push(
				`${cost.title || cost.category}: ${formatMoney(cost.amount, currency)} due ${formatWhen(day, today)}`
			);
		}
		if (!fresh.length && !payments.length) continue;
		// Overdue first, as the overview already orders them, then the costs.
		const all = [...fresh.map((f) => f.line), ...payments];
		const lines = all.slice(0, MAX_LINES);
		if (all.length > MAX_LINES) lines.push(`and ${all.length - MAX_LINES} more`);
		const overdue = fresh.filter((f) => f.overdue).length;
		const soon = fresh.length - overdue;
		const summary = [
			overdue && `${overdue} overdue`,
			soon && `${soon} due soon`,
			payments.length &&
				`${payments.length} ${payments.length === 1 ? 'payment' : 'payments'} coming up`
		]
			.filter(Boolean)
			.join(', ');
		messages.push({
			slug,
			title: `${file.vehicle.name}: ${summary}`,
			body: lines.join('\n'),
			url: fresh.length ? `/v/${slug}` : `/v/${slug}/costs`,
			markers
		});
	}
	return { messages, keep };
}

function lowerFirst(text: string): string {
	return text.charAt(0).toLowerCase() + text.slice(1);
}
