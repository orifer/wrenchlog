import { error, json } from '@sveltejs/kit';
import { describeDevice } from '#lib/server/auth/sessions.js';
import {
	addSubscription,
	removeSubscription,
	subscriptionInput,
	vapidPublicKey
} from '#lib/server/push/push.js';
import type { RequestHandler } from './$types';

/** The server's public key, for a device to subscribe with. */
export const GET: RequestHandler = async () => json({ publicKey: await vapidPublicKey() });

/** Saves this device's subscription. JSON only, so another site can't send it. */
export const POST: RequestHandler = async ({ request }) => {
	if (!request.headers.get('content-type')?.startsWith('application/json')) error(415);
	const parsed = subscriptionInput.safeParse(await request.json().catch(() => null));
	if (!parsed.success) error(400, 'Not a push subscription');
	await addSubscription(
		parsed.data,
		describeDevice(request.headers.get('user-agent')),
		request.headers.get('origin') ?? ''
	);
	return json({ ok: true });
};

/** Forgets this device's subscription. */
export const DELETE: RequestHandler = async ({ request }) => {
	if (!request.headers.get('content-type')?.startsWith('application/json')) error(415);
	const body = (await request.json().catch(() => null)) as { endpoint?: unknown } | null;
	if (typeof body?.endpoint !== 'string') error(400, 'No endpoint');
	await removeSubscription(body.endpoint);
	return json({ ok: true });
};
