import { describe, it, expect, vi, beforeEach } from 'vitest';

const files = new Map<string, string>();
vi.mock('fs', () => ({
	mkdirSync: vi.fn(),
	writeFileSync: vi.fn((p: string, data: string) => { files.set(p, data); }),
	readFileSync: vi.fn((p: string) => {
		const data = files.get(p);
		if (data === undefined) throw new Error('ENOENT');
		return data;
	}),
}));
vi.mock('os', () => ({ homedir: () => '/mock-home', hostname: () => 'test-host' }));

import { saveLaunchRecord, loadLaunchRecord } from './launchRecords.js';

const SID = '123e4567-e89b-42d3-a456-426614174000';

describe('launchRecords', () => {
	beforeEach(() => files.clear());

	it('round-trips what a session was launched with', () => {
		saveLaunchRecord(SID, {
			cwd: '/work/app',
			systemPrompt: 'You are Pam.',
			mcpConfigPath: '/cfg/mcp.json',
			extraFlags: ['--permission-mode', 'auto'],
		});
		expect(loadLaunchRecord(SID)).toEqual({
			cwd: '/work/app',
			systemPrompt: 'You are Pam.',
			mcpConfigPath: '/cfg/mcp.json',
			extraFlags: ['--permission-mode', 'auto'],
		});
	});

	it('returns null when no record exists (session not started by the hub)', () => {
		expect(loadLaunchRecord(SID)).toBeNull();
	});

	it('refuses session ids that are not UUIDs, so ids never become paths', () => {
		saveLaunchRecord('../../etc/passwd', { cwd: '/', systemPrompt: 'x' });
		expect(files.size).toBe(0);
		expect(loadLaunchRecord('../../etc/passwd')).toBeNull();
	});
});
