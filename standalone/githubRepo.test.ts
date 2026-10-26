import { describe, it, expect } from 'vitest';
import { githubWebUrlFromRemote } from './githubRepo.js';

describe('githubWebUrlFromRemote', () => {
	it('converts scp-style ssh remotes', () => {
		expect(githubWebUrlFromRemote('git@github.com:Sales-Factory-Media/kantoor.git\n')).toBe('https://github.com/Sales-Factory-Media/kantoor');
	});

	it('converts ssh:// remotes', () => {
		expect(githubWebUrlFromRemote('ssh://git@github.com/owner/repo.git')).toBe('https://github.com/owner/repo');
	});

	it('converts https remotes with and without .git or credentials', () => {
		expect(githubWebUrlFromRemote('https://github.com/owner/repo.git')).toBe('https://github.com/owner/repo');
		expect(githubWebUrlFromRemote('https://github.com/owner/repo')).toBe('https://github.com/owner/repo');
		expect(githubWebUrlFromRemote('https://user:token@github.com/owner/repo.git')).toBe('https://github.com/owner/repo');
	});

	it('returns null for non-GitHub remotes', () => {
		expect(githubWebUrlFromRemote('git@gitlab.com:owner/repo.git')).toBeNull();
		expect(githubWebUrlFromRemote('')).toBeNull();
	});
});
