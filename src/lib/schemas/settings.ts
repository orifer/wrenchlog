import { z } from 'zod';
import { DATE_STYLES, NUMBER_STYLES } from '../format';
import { DISTANCE_UNITS, PRESSURE_UNITS, TORQUE_UNITS } from '../units';

export const SETTINGS_SCHEMA_VERSION = 1;

export const dueSoonSchema = z.object({
	/** Share of the interval at its end that counts as "due soon". */
	share: z.number().min(0).max(0.5).default(0.1),
	/** The due-soon window is never longer than this many km… */
	capKm: z.number().int().min(0).max(100_000).default(500),
	/** …or this many days. */
	capDays: z.number().int().min(0).max(365).default(30)
});

export const scheduleSettingsSchema = z.object({
	dueSoon: dueSoonSchema.default({ share: 0.1, capKm: 500, capDays: 30 }),
	/** Recent period used to work out the average km per day. */
	kmPerDayWindowDays: z.number().int().min(30).max(3650).default(365)
});

export const settingsFileSchema = z.object({
	schemaVersion: z.literal(SETTINGS_SCHEMA_VERSION),
	/** scrypt hash of the password. Missing until first start is completed. */
	passwordHash: z.string().optional(),
	/** ISO 4217 code used to show costs. */
	currency: z
		.string()
		.regex(/^[A-Z]{3}$/)
		.default('EUR'),
	/** How values are shown and entered; stored values stay in km, bar and Nm. */
	units: z
		.object({
			distance: z.enum(DISTANCE_UNITS).default('km'),
			pressure: z.enum(PRESSURE_UNITS).default('bar'),
			torque: z.enum(TORQUE_UNITS).default('Nm')
		})
		.default({ distance: 'km', pressure: 'bar', torque: 'Nm' }),
	/** How numbers and dates are written; the words stay English. */
	format: z
		.object({
			numbers: z.enum(NUMBER_STYLES).default('comma-dot'),
			dates: z.enum(DATE_STYLES).default('day-month')
		})
		.default({ numbers: 'comma-dot', dates: 'day-month' }),
	schedule: scheduleSettingsSchema.default({
		dueSoon: { share: 0.1, capKm: 500, capDays: 30 },
		kmPerDayWindowDays: 365
	})
});

export type DueSoonSettings = z.infer<typeof dueSoonSchema>;
export type ScheduleSettings = z.infer<typeof scheduleSettingsSchema>;
export type SettingsFile = z.infer<typeof settingsFileSchema>;

export const DEFAULT_SCHEDULE_SETTINGS: ScheduleSettings = scheduleSettingsSchema.parse({});
