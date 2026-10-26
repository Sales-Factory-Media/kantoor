/**
 * Resolve the GitHub web page for a workspace's git repo, so the dashboard can
 * offer a "GitHub ↗" link on each active agent's card.
 */

import { execFile } from 'child_process';
import { openUrlInExternalBrowser } from './openExternal.js';

/**
 * Turn a git remote URL into its GitHub web URL, or null when the remote is not
 * on github.com. Handles `git@github.com:owner/repo.git`,
 * `ssh://git@github.com/owner/repo.git` and `https://github.com/owner/repo(.git)`.
 */
export function githubWebUrlFromRemote(remote: string): string | null {
	const m = remote.trim().match(/^(?:git@github\.com:|(?:ssh:\/\/)?git@github\.com\/|https?:\/\/(?:[^@/]+@)?github\.com\/)([^/\s]+)\/([^/\s]+?)(?:\.git)?\/?$/i);
	if (!m) return null;
	return `https://github.com/${m[1]}/${m[2]}`;
}

/** Read `origin` of the repo at `workspacePath`; resolves null if there is none. */
export function githubWebUrlForWorkspace(workspacePath: string): Promise<string | null> {
	return new Promise((resolve) => {
		execFile('git', ['-C', workspacePath, 'remote', 'get-url', 'origin'], { timeout: 5000 }, (err, stdout) => {
			resolve(err ? null : githubWebUrlFromRemote(String(stdout)));
		});
	});
}

/** Open the workspace's GitHub repo page in the external browser (Chrome). */
export async function openWorkspaceRepoOnGithub(workspacePath: string): Promise<void> {
	if (typeof workspacePath !== 'string' || !workspacePath) return;
	const url = await githubWebUrlForWorkspace(workspacePath);
	if (!url) {
		console.warn(`[githubRepo] No GitHub origin remote for ${workspacePath}`);
		return;
	}
	openUrlInExternalBrowser(url);
}
