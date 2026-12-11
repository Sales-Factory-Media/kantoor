import { describe, expect, it } from 'vitest';
import { buildClickupProxyUrl, isAllowedClickupProxyCall } from './clickupClient.js';

describe('isAllowedClickupProxyCall', () => {
	it('allows the everyday ticket calls', () => {
		expect(isAllowedClickupProxyCall('GET', 'task/1240ccexgh7')).toBe(true);
		expect(isAllowedClickupProxyCall('PUT', 'task/1240ccexgh7')).toBe(true);
		expect(isAllowedClickupProxyCall('GET', 'task/abc/comment')).toBe(true);
		expect(isAllowedClickupProxyCall('POST', 'task/abc/comment')).toBe(true);
		expect(isAllowedClickupProxyCall('POST', 'task/abc/dependency')).toBe(true);
		expect(isAllowedClickupProxyCall('GET', 'list/1200680000018150')).toBe(true);
		expect(isAllowedClickupProxyCall('GET', 'list/1200680000018150/task')).toBe(true);
	});

	it('refuses deletes, other methods and other paths', () => {
		expect(isAllowedClickupProxyCall('DELETE', 'task/abc')).toBe(false);
		expect(isAllowedClickupProxyCall('POST', 'task/abc')).toBe(false);
		expect(isAllowedClickupProxyCall('PUT', 'list/123')).toBe(false);
		expect(isAllowedClickupProxyCall('GET', 'team')).toBe(false);
		expect(isAllowedClickupProxyCall('GET', 'task/abc/../../team')).toBe(false);
		expect(isAllowedClickupProxyCall('GET', 'task/abc?x=1')).toBe(false);
		expect(isAllowedClickupProxyCall('get', 'task/abc')).toBe(false);
	});
});

describe('buildClickupProxyUrl', () => {
	it('adds plain query values and drops odd keys or values', () => {
		const url = new URL(buildClickupProxyUrl('list/1/task', {
			subtasks: true,
			page: 2,
			'statuses[]': 'to do',
			'bad key': 'x',
			nested: { a: 1 },
		}));
		expect(url.pathname).toBe('/api/v2/list/1/task');
		expect(url.searchParams.get('subtasks')).toBe('true');
		expect(url.searchParams.get('page')).toBe('2');
		expect(url.searchParams.get('statuses[]')).toBe('to do');
		expect(url.searchParams.has('bad key')).toBe(false);
		expect(url.searchParams.has('nested')).toBe(false);
	});
});
