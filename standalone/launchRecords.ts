/**
 * Launch records: what each agent session was started with, so a restart from
 * the UI (`claude --resume <id>`) gets the same setup back.
 *
 * Why: Claude Code keeps the first system prompt of a conversation (system
 * prompt snapshot) only until the conversation is compacted, and it never
 * keeps `--mcp-config` or `--permission-mode`. A bare `claude --resume` used to
 * bring an agent back without MemPalace / peers MCP servers and without auto
 * permission mode, and without its role prompt after the next compaction.
 *
 * One small JSON file per session under `~/.pixel-agents/launches/`.
 */

import * as fs from 'fs';
import * as path from 'path';
import { SETTINGS_DIR } from './serverContext.js';

const LAUNCH_RECORDS_DIR = path.join(SETTINGS_DIR, 'launches');
// Session ids are UUIDs (crypto.randomUUID). Anything else is refused so an id
// can never turn into a path outside the records folder.
const SESSION_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface LaunchRecord {
	cwd: string;
	systemPrompt: string;
	mcpConfigPath?: string;
	extraFlags?: string[];
}

function recordPath(sessionId: string): string | null {
	if (!SESSION_ID_PATTERN.test(sessionId)) return null;
	return path.join(LAUNCH_RECORDS_DIR, `${sessionId}.json`);
}

export function saveLaunchRecord(sessionId: string, record: LaunchRecord): void {
	const file = recordPath(sessionId);
	if (!file) return;
	try {
		fs.mkdirSync(LAUNCH_RECORDS_DIR, { recursive: true });
		fs.writeFileSync(file, JSON.stringify(record), { encoding: 'utf-8', mode: 0o600 });
	} catch (err) {
		console.warn(`[LaunchRecords] Could not save launch record for ${sessionId}:`, err);
	}
}

export function loadLaunchRecord(sessionId: string): LaunchRecord | null {
	const file = recordPath(sessionId);
	if (!file) return null;
	try {
		const parsed = JSON.parse(fs.readFileSync(file, 'utf-8')) as Partial<LaunchRecord>;
		if (typeof parsed.cwd !== 'string' || typeof parsed.systemPrompt !== 'string') return null;
		return {
			cwd: parsed.cwd,
			systemPrompt: parsed.systemPrompt,
			mcpConfigPath: typeof parsed.mcpConfigPath === 'string' ? parsed.mcpConfigPath : undefined,
			extraFlags: Array.isArray(parsed.extraFlags) ? parsed.extraFlags.filter((f): f is string => typeof f === 'string') : undefined,
		};
	} catch {
		return null;
	}
}
