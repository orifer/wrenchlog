/**
 * Web Push sending with Node's own crypto, so the container needs no extra
 * packages: VAPID (RFC 8292) to identify the server and aes128gcm (RFC 8291)
 * to encrypt the message for the device.
 */

import {
	createECDH,
	createHmac,
	createCipheriv,
	createPrivateKey,
	randomBytes,
	sign
} from 'node:crypto';

export interface VapidKeys {
	/** Uncompressed P-256 public key, base64url (65 bytes). */
	publicKey: string;
	/** P-256 private key, base64url (32 bytes). */
	privateKey: string;
}

export interface PushSubscriptionKeys {
	/** The device's public key, base64url. */
	p256dh: string;
	/** The device's auth secret, base64url. */
	auth: string;
}

export interface PushTarget {
	endpoint: string;
	keys: PushSubscriptionKeys;
}

const b64 = (data: Buffer | string) => Buffer.from(data).toString('base64url');
const unb64 = (text: string) => Buffer.from(text, 'base64url');

export function generateVapidKeys(): VapidKeys {
	const ecdh = createECDH('prime256v1');
	ecdh.generateKeys();
	return { publicKey: b64(ecdh.getPublicKey()), privateKey: b64(ecdh.getPrivateKey()) };
}

/** The Authorization header that tells the push service who is sending. */
export function vapidAuthorization(
	endpoint: string,
	keys: VapidKeys,
	subject: string,
	now: number = Date.now()
): string {
	const pub = unb64(keys.publicKey);
	const key = createPrivateKey({
		format: 'jwk',
		key: {
			kty: 'EC',
			crv: 'P-256',
			d: keys.privateKey,
			x: b64(pub.subarray(1, 33)),
			y: b64(pub.subarray(33, 65))
		}
	});
	const header = b64(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
	const claims = b64(
		JSON.stringify({
			aud: new URL(endpoint).origin,
			exp: Math.floor(now / 1000) + 12 * 60 * 60,
			sub: subject
		})
	);
	const signature = sign('sha256', Buffer.from(`${header}.${claims}`), {
		key,
		dsaEncoding: 'ieee-p1363'
	});
	return `vapid t=${header}.${claims}.${b64(signature)}, k=${keys.publicKey}`;
}

function hmac(key: Buffer, data: Buffer): Buffer {
	return createHmac('sha256', key).update(data).digest();
}

/** Encrypts a message for one device as a single aes128gcm record. */
export function encryptPayload(
	payload: string,
	device: PushSubscriptionKeys,
	salt: Buffer = randomBytes(16)
): Buffer {
	const uaPublic = unb64(device.p256dh);
	const authSecret = unb64(device.auth);
	if (uaPublic.length !== 65 || authSecret.length < 16) throw new Error('Invalid device keys');

	const server = createECDH('prime256v1');
	server.generateKeys();
	const asPublic = server.getPublicKey();
	const ecdhSecret = server.computeSecret(uaPublic);

	// RFC 8291 section 3.4.
	const prkKey = hmac(authSecret, ecdhSecret);
	const keyInfo = Buffer.concat([Buffer.from('WebPush: info\0'), uaPublic, asPublic, Buffer.of(1)]);
	const ikm = hmac(prkKey, keyInfo);
	const prk = hmac(salt, ikm);
	const cek = hmac(prk, Buffer.from('Content-Encoding: aes128gcm\0\x01')).subarray(0, 16);
	const nonce = hmac(prk, Buffer.from('Content-Encoding: nonce\0\x01')).subarray(0, 12);

	const cipher = createCipheriv('aes-128-gcm', cek, nonce);
	// 0x02 marks the last (and only) record.
	const body = Buffer.concat([
		cipher.update(Buffer.concat([Buffer.from(payload, 'utf8'), Buffer.of(2)])),
		cipher.final(),
		cipher.getAuthTag()
	]);

	const header = Buffer.alloc(16 + 4 + 1);
	salt.copy(header, 0);
	header.writeUInt32BE(4096, 16);
	header.writeUInt8(asPublic.length, 20);
	return Buffer.concat([header, asPublic, body]);
}

/** A push service address: https only, so a stored subscription can't point inside the network. */
export function isPushEndpoint(value: string): boolean {
	try {
		const url = new URL(value);
		return url.protocol === 'https:' && !url.username && !url.password;
	} catch {
		return false;
	}
}

export type Fetch = (url: string, init: RequestInit) => Promise<Response>;

/**
 * Sends one message to one device. Returns the push service's HTTP status:
 * 201 is delivered, 404 and 410 mean the subscription is gone.
 */
export async function sendPush(
	target: PushTarget,
	payload: string,
	vapid: VapidKeys,
	subject: string,
	fetchImpl: Fetch = fetch
): Promise<number> {
	if (!isPushEndpoint(target.endpoint)) return 400;
	const response = await fetchImpl(target.endpoint, {
		method: 'POST',
		headers: {
			authorization: vapidAuthorization(target.endpoint, vapid, subject),
			'content-encoding': 'aes128gcm',
			'content-type': 'application/octet-stream',
			ttl: String(24 * 60 * 60),
			urgency: 'normal'
		},
		body: new Uint8Array(encryptPayload(payload, target.keys)),
		signal: AbortSignal.timeout(15_000)
	});
	await response.body?.cancel();
	return response.status;
}
