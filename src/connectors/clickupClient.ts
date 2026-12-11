import * as https from 'https';

export interface ClickUpTask {
	id: string;
	name: string;
	status: { status: string; color: string };
	assignees: Array<{ username: string }>;
	url: string;
	priority: { id: string } | null;
	parent: string | null;
	/** ClickUp date_updated — epoch ms as a string. */
	dateUpdated?: string;
}

export interface ClickUpStatusGroup {
	name: string;
	color: string;
	tasks: ClickUpTask[];
}

export interface ClickUpConfig {
	apiToken: string;
	/** One or more ClickUp list IDs to poll. Tickets from all lists are merged
	 *  (deduped by task id) and grouped by status. */
	listIds: string[];
}

/**
 * Normalize a raw connector_config into a deduped list-id array. Accepts the
 * new `listIds: string[]` shape and the legacy single `listId: string` shape
 * (older DB rows) so existing buildings keep working without a migration.
 */
export function normalizeListIds(raw: Record<string, unknown>): string[] {
	const ids: string[] = [];
	if (Array.isArray(raw.listIds)) {
		for (const v of raw.listIds) {
			if (typeof v === 'string' && v.trim()) ids.push(v.trim());
		}
	}
	if (typeof raw.listId === 'string' && raw.listId.trim()) ids.push(raw.listId.trim());
	return [...new Set(ids)];
}

const FETCH_TIMEOUT_MS = 15000;

function fetchJson(url: string, headers: Record<string, string>): Promise<unknown> {
	return new Promise((resolve, reject) => {
		const req = https.get(url, { headers }, (res) => {
			let data = '';
			res.on('data', (chunk: Buffer) => { data += chunk.toString(); });
			res.on('error', (err) => reject(new Error(`ClickUp response error: ${err.message}`)));
			res.on('end', () => {
				if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300) {
					try { resolve(JSON.parse(data)); }
					catch (e) { reject(new Error(`Invalid JSON from ClickUp: ${(e as Error).message}`)); }
				} else {
					reject(new Error(`ClickUp API ${res.statusCode}: ${data.slice(0, 200)}`));
				}
			});
		});
		req.setTimeout(FETCH_TIMEOUT_MS, () => {
			req.destroy(new Error(`ClickUp request timed out after ${FETCH_TIMEOUT_MS}ms`));
		});
		req.on('error', reject);
	});
}

// ClickUp's v2 /list/{id}/task endpoint paginates at 100 tasks/page.
// `last_page` on the response tells us when to stop.
const CLICKUP_PAGE_SIZE = 100;
const CLICKUP_MAX_PAGES = 50; // hard safety cap = 5000 tasks

type ClickUpTaskApi = {
	id: string;
	name: string;
	status: { status: string; color: string };
	assignees: Array<{ username: string }>;
	url: string;
	priority: { id: string } | null;
	parent: string | null;
	date_updated?: string;
};

export async function fetchListTasks(config: ClickUpConfig): Promise<ClickUpStatusGroup[]> {
	const allTasks: ClickUpTaskApi[] = [];
	// A task can belong to multiple lists (ClickUp's multi-list feature), so
	// dedupe by task id across every configured list.
	const seenTaskIds = new Set<string>();
	for (const listId of config.listIds) {
		for (let page = 0; page < CLICKUP_MAX_PAGES; page++) {
			const url = `https://api.clickup.com/api/v2/list/${listId}/task?include_closed=false&subtasks=true&page=${page}`;
			const data = await fetchJson(url, { Authorization: config.apiToken }) as {
				tasks: ClickUpTaskApi[];
				last_page?: boolean;
			};
			const tasks = data.tasks ?? [];
			for (const t of tasks) {
				if (seenTaskIds.has(t.id)) continue;
				seenTaskIds.add(t.id);
				allTasks.push(t);
			}
			if (data.last_page === true) break;
			if (tasks.length < CLICKUP_PAGE_SIZE) break;
		}
	}

	// Group tasks by status
	const statusMap = new Map<string, ClickUpStatusGroup>();
	for (const task of allTasks) {
		const key = task.status.status;
		if (!statusMap.has(key)) {
			statusMap.set(key, { name: key, color: task.status.color, tasks: [] });
		}
		statusMap.get(key)!.tasks.push({
			id: task.id,
			name: task.name,
			status: task.status,
			assignees: task.assignees || [],
			url: task.url,
			priority: task.priority,
			parent: task.parent || null,
			dateUpdated: task.date_updated,
		});
	}

	return [...statusMap.values()];
}

export async function addTaskComment(config: ClickUpConfig, taskId: string, commentText: string): Promise<void> {
	const url = `https://api.clickup.com/api/v2/task/${taskId}/comment`;
	const body = JSON.stringify({ comment_text: commentText });

	return new Promise((resolve, reject) => {
		const urlObj = new URL(url);
		const req = https.request({
			hostname: urlObj.hostname,
			path: urlObj.pathname,
			method: 'POST',
			headers: {
				'Authorization': config.apiToken,
				'Content-Type': 'application/json',
				'Content-Length': Buffer.byteLength(body),
			},
		}, (res) => {
			let data = '';
			res.on('data', (chunk: Buffer) => { data += chunk.toString(); });
			res.on('end', () => {
				if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300) {
					resolve();
				} else {
					reject(new Error(`ClickUp comment API ${res.statusCode}: ${data.slice(0, 200)}`));
				}
			});
		});
		req.setTimeout(FETCH_TIMEOUT_MS, () => {
			req.destroy(new Error(`ClickUp comment request timed out`));
		});
		req.on('error', reject);
		req.write(body);
		req.end();
	});
}

// ── Agent proxy ──────────────────────────────────────────────
// Agents call the hub (`POST /api/clickup`) instead of the ClickUp MCP for the
// ticket operations they do all day. The MCP has a shared daily cap per
// account (300 calls); the REST API with the building token does not.
// Only the calls below are allowed — nothing that deletes or touches
// workspace settings.

export type ClickupProxyMethod = 'GET' | 'POST' | 'PUT';

const CLICKUP_ID = '[A-Za-z0-9_-]+';
const CLICKUP_PROXY_ALLOWLIST: Array<{ method: ClickupProxyMethod; pattern: RegExp }> = [
	{ method: 'GET', pattern: new RegExp(`^task/${CLICKUP_ID}$`) },
	{ method: 'PUT', pattern: new RegExp(`^task/${CLICKUP_ID}$`) },
	{ method: 'GET', pattern: new RegExp(`^task/${CLICKUP_ID}/comment$`) },
	{ method: 'POST', pattern: new RegExp(`^task/${CLICKUP_ID}/comment$`) },
	{ method: 'POST', pattern: new RegExp(`^task/${CLICKUP_ID}/dependency$`) },
	{ method: 'GET', pattern: new RegExp(`^list/${CLICKUP_ID}$`) },
	{ method: 'GET', pattern: new RegExp(`^list/${CLICKUP_ID}/task$`) },
];

/** True if an agent may make this ClickUp call through the hub. `path` is
 *  relative to /api/v2 with no leading slash and no query string. */
export function isAllowedClickupProxyCall(method: string, path: string): method is ClickupProxyMethod {
	return CLICKUP_PROXY_ALLOWLIST.some(rule => rule.method === method && rule.pattern.test(path));
}

/** Allowed query keys (all plain values). Keeps agents from passing anything
 *  odd through to ClickUp. */
const CLICKUP_PROXY_QUERY_KEY = /^[a-z_[\]]+$/;

export function buildClickupProxyUrl(path: string, query?: Record<string, unknown>): string {
	const url = new URL(`https://api.clickup.com/api/v2/${path}`);
	if (query) {
		for (const [key, value] of Object.entries(query)) {
			if (!CLICKUP_PROXY_QUERY_KEY.test(key)) continue;
			if (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean') continue;
			url.searchParams.append(key, String(value));
		}
	}
	return url.toString();
}

export interface ClickupProxyResult {
	status: number;
	data: unknown;
}

export function clickupProxyRequest(
	config: Pick<ClickUpConfig, 'apiToken'>,
	method: ClickupProxyMethod,
	path: string,
	query?: Record<string, unknown>,
	body?: unknown,
): Promise<ClickupProxyResult> {
	const urlObj = new URL(buildClickupProxyUrl(path, query));
	const payload = body === undefined || method === 'GET' ? undefined : JSON.stringify(body);
	return new Promise((resolve, reject) => {
		const headers: Record<string, string | number> = { Authorization: config.apiToken };
		if (payload !== undefined) {
			headers['Content-Type'] = 'application/json';
			headers['Content-Length'] = Buffer.byteLength(payload);
		}
		const req = https.request({
			hostname: urlObj.hostname,
			path: urlObj.pathname + urlObj.search,
			method,
			headers,
		}, (res) => {
			let data = '';
			res.on('data', (chunk: Buffer) => { data += chunk.toString(); });
			res.on('error', (err) => reject(new Error(`ClickUp response error: ${err.message}`)));
			res.on('end', () => {
				let parsed: unknown = data;
				try { parsed = data ? JSON.parse(data) : null; } catch { /* keep raw text */ }
				resolve({ status: res.statusCode ?? 0, data: parsed });
			});
		});
		req.setTimeout(FETCH_TIMEOUT_MS, () => {
			req.destroy(new Error(`ClickUp request timed out after ${FETCH_TIMEOUT_MS}ms`));
		});
		req.on('error', reject);
		if (payload !== undefined) req.write(payload);
		req.end();
	});
}
