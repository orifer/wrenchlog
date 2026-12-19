import { describe, expect, it } from 'vitest';
import {
	isFormSubmission,
	isHttps,
	isSameOriginForm,
	bodyOver,
	tooLargeForVisitor
} from './request-origin.js';

function post(headers: Record<string, string>, type = 'application/x-www-form-urlencoded') {
	return new Request('http://localhost/login', {
		method: 'POST',
		headers: { 'content-type': type, ...headers }
	});
}

describe('isFormSubmission', () => {
	it('covers the content types a browser form can send', () => {
		expect(isFormSubmission(post({}))).toBe(true);
		expect(isFormSubmission(post({}, 'multipart/form-data; boundary=x'))).toBe(true);
		expect(isFormSubmission(post({}, 'text/plain'))).toBe(true);
		expect(isFormSubmission(post({}, 'application/json'))).toBe(false);
		expect(isFormSubmission(new Request('http://localhost/'))).toBe(false);
	});
});

describe('isSameOriginForm', () => {
	const PUBLIC = 'https://wrenchlog.example.com';

	it('accepts the local address over plain http', () => {
		const r = post({ origin: 'http://192.168.1.20:3002', host: '192.168.1.20:3002' });
		expect(isSameOriginForm(r, PUBLIC)).toBe(true);
	});

	it('accepts the public address through the tunnel', () => {
		const r = post({ origin: PUBLIC, host: 'wrenchlog.example.com' });
		expect(isSameOriginForm(r, PUBLIC)).toBe(true);
	});

	it('accepts the public origin when a proxy rewrote the host', () => {
		const r = post({ origin: PUBLIC, host: 'wrenchlog:3000' });
		expect(isSameOriginForm(r, PUBLIC)).toBe(true);
	});

	it('refuses other sites, a missing origin and odd schemes', () => {
		expect(
			isSameOriginForm(
				post({ origin: 'https://evil.example', host: 'wrenchlog.example.com' }),
				PUBLIC
			)
		).toBe(false);
		expect(isSameOriginForm(post({ host: 'wrenchlog.example.com' }), PUBLIC)).toBe(false);
		expect(isSameOriginForm(post({ origin: 'null', host: 'wrenchlog.example.com' }), PUBLIC)).toBe(
			false
		);
		expect(
			isSameOriginForm(
				post({ origin: 'http://192.168.1.20:4000', host: '192.168.1.20:3002' }),
				undefined
			)
		).toBe(false);
	});
});

describe('isHttps', () => {
	it('follows the tunnel header, then the form origin, else plain http', () => {
		expect(isHttps(post({ 'x-forwarded-proto': 'https' }))).toBe(true);
		expect(isHttps(post({ 'x-forwarded-proto': 'http', origin: 'https://a.example' }))).toBe(false);
		expect(isHttps(post({ origin: 'https://a.example' }))).toBe(true);
		expect(isHttps(post({ origin: 'http://192.168.1.20:3002' }))).toBe(false);
		expect(isHttps(new Request('http://localhost/'))).toBe(false);
	});
});

describe('tooLargeForVisitor', () => {
	it('judges the size from the headers alone', () => {
		expect(tooLargeForVisitor(post({ 'content-length': '120' }))).toBe(false);
		expect(tooLargeForVisitor(post({ 'content-length': String(20 * 1024 * 1024) }))).toBe(true);
		expect(tooLargeForVisitor(post({ 'content-length': 'lots' }))).toBe(true);
		expect(tooLargeForVisitor(post({ 'transfer-encoding': 'chunked' }))).toBe(true);
		expect(tooLargeForVisitor(new Request('http://localhost/login'))).toBe(false);
	});
});

describe('bodyOver', () => {
	it('refuses a body over the limit, or of unknown size, before reading it', () => {
		expect(bodyOver(post({ 'content-length': '100' }), 100)).toBe(false);
		expect(bodyOver(post({ 'content-length': '101' }), 100)).toBe(true);
		expect(bodyOver(post({ 'transfer-encoding': 'chunked' }), 100)).toBe(true);
		expect(bodyOver(new Request('http://localhost/'), 0)).toBe(false);
	});
});
