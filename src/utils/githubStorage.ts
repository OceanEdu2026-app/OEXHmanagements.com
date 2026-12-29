import { DATA_VERSION } from '../data/seed';
import { OceanStore } from '../types/ocean';
import { tryParseNativeOceanExport } from './importNativeOcean';

export const GITHUB_SYNC_CONFIG_KEY = 'oceanEdu.githubSync.v1';

export type GithubSyncMode = 'github' | 'script' | 'static';

export type GithubSyncState =
  | 'idle'
  | 'pulling'
  | 'pushing'
  | 'synced'
  | 'dirty'
  | 'error'
  | 'conflict';

export interface GithubSyncConfig {
  mode: GithubSyncMode;
  owner: string;
  repo: string;
  branch: string;
  filePath: string;
  /** Stored ONLY in local browser storage under GITHUB_SYNC_CONFIG_KEY. Never committed or exported. */
  token: string;
  scriptUrl: string;
  autoPull: boolean;
  autoPush: boolean;
  lastSha: string;
  lastSyncedAt: string;
  lastCommitUrl: string;
}

export interface PullResult {
  ok: boolean;
  rawJson?: string;
  sha?: string;
  sourceLabel?: string;
  error?: string;
}

export interface PushResult {
  ok: boolean;
  sha?: string;
  commitUrl?: string;
  conflict?: boolean;
  remoteSha?: string;
  error?: string;
}

// ---------- Safe browser storage helpers (never throw white screen) ----------

export function safeLocalGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function safeLocalSet(key: string, value: string): boolean {
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function safeLocalRemove(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

export function safeSessionGet(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

export function safeSessionSet(key: string, value: string): boolean {
  try {
    window.sessionStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function safeSessionRemove(key: string): void {
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // ignore
  }
}

// ---------- GitHub repo auto-detection & config persistence ----------

export function detectGitHubRepoFromLocation(): { owner: string; repo: string } | null {
  try {
    const host = window.location.hostname.toLowerCase();
    if (!host.endsWith('.github.io')) return null;
    const owner = host.replace(/\.github\.io$/, '').trim();
    if (!owner) return null;
    const segments = window.location.pathname.split('/').filter(Boolean);
    const first = segments[0];
    const repo =
      first && !(segments.length === 1 && first === 'docs')
        ? first
        : `${owner}.github.io`;
    return { owner, repo };
  } catch {
    return null;
  }
}

export function createDefaultGithubConfig(): GithubSyncConfig {
  const detected = detectGitHubRepoFromLocation();
  return {
    mode: detected ? 'github' : 'static',
    owner: detected?.owner || '',
    repo: detected?.repo || '',
    branch: 'main',
    filePath: 'public/data/ocean-edu-data.json',
    token: '',
    scriptUrl: '',
    autoPull: true,
    autoPush: false,
    lastSha: '',
    lastSyncedAt: '',
    lastCommitUrl: '',
  };
}

export function loadGithubSyncConfig(): GithubSyncConfig {
  const defaults = createDefaultGithubConfig();
  try {
    const raw = safeLocalGet(GITHUB_SYNC_CONFIG_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<GithubSyncConfig>;
    return {
      ...defaults,
      ...parsed,
      owner: (parsed.owner ?? defaults.owner).trim(),
      repo: (parsed.repo ?? defaults.repo).trim(),
      branch: (parsed.branch || defaults.branch).trim() || 'main',
      filePath: normalizeRepoPath(parsed.filePath || defaults.filePath),
      token: typeof parsed.token === 'string' ? parsed.token.trim() : '',
      scriptUrl: typeof parsed.scriptUrl === 'string' ? parsed.scriptUrl.trim() : '',
    };
  } catch {
    return defaults;
  }
}

export function saveGithubSyncConfig(config: GithubSyncConfig): void {
  safeLocalSet(GITHUB_SYNC_CONFIG_KEY, JSON.stringify(config));
}

export function normalizeRepoPath(path: string): string {
  const cleaned = path.trim().replace(/^\/+/, '').replace(/\/+/g, '/');
  return cleaned || 'public/data/ocean-edu-data.json';
}

export function isGithubPushConfigured(config: GithubSyncConfig): boolean {
  if (config.mode === 'github') {
    return Boolean(config.owner.trim() && config.repo.trim() && config.token.trim());
  }
  if (config.mode === 'script') {
    return Boolean(config.scriptUrl.trim());
  }
  return false;
}

// ---------- UTF-8 Safe Base64 (Vietnamese & large JSON safe) ----------

export function utf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export function base64ToUtf8(base64: string): string {
  const clean = base64.replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder('utf-8').decode(bytes);
}

// ---------- Payload serialization & hydration ----------

/**
 * Serializes OceanStore for GitHub repository storage.
 * Strips local rollback `snapshots` to keep the repo JSON lean (~450KB)
 * and guarantees no GitHub PAT or browser session secrets are ever included.
 */
export function serializeStoreForGitHub(store: OceanStore): string {
  const { snapshots: _omittedSnapshots, ...cleanStore } = store;
  const payload = {
    ...cleanStore,
    dataVersion: DATA_VERSION,
    storageKey: 'oceanEdu.v1' as const,
    savedAt: new Date().toISOString(),
    snapshots: [],
  };
  return JSON.stringify(payload, null, 2);
}

function unwrapRemotePayload(parsed: unknown): Record<string, unknown> | null {
  if (!parsed || typeof parsed !== 'object') return null;
  const obj = parsed as Record<string, unknown>;
  if (obj.data && typeof obj.data === 'object' && !Array.isArray(obj.data)) {
    return obj.data as Record<string, unknown>;
  }
  if (typeof obj.data === 'string') {
    try {
      const inner = JSON.parse(obj.data) as Record<string, unknown>;
      if (inner && typeof inner === 'object') return inner;
    } catch {
      // fall through
    }
  }
  if (obj.payload && typeof obj.payload === 'object' && !Array.isArray(obj.payload)) {
    return obj.payload as Record<string, unknown>;
  }
  return obj;
}

export function hydrateRemoteJson(
  rawJson: string,
  prevStore: OceanStore
): { ok: true; store: OceanStore; remoteRev: number } | { ok: false; error: string } {
  try {
    const rawParsed = JSON.parse(rawJson);
    const parsed = unwrapRemotePayload(rawParsed);
    if (!parsed) {
      return { ok: false, error: 'Tệp JSON từ GitHub không đúng cấu trúc đối tượng.' };
    }

    // 1. Check if it's a native Ocean EDU export (nested classes[].students or remarks export)
    const nativeConverted = tryParseNativeOceanExport(parsed, prevStore);
    if (nativeConverted) {
      return {
        ok: true,
        store: {
          ...nativeConverted,
          dataVersion: DATA_VERSION,
          storageKey: 'oceanEdu.v1',
          snapshots: prevStore.snapshots,
        },
        remoteRev: nativeConverted.rev,
      };
    }

    // 2. Otherwise validate canonical OceanStore format
    const asStore = parsed as Partial<OceanStore>;
    if (!Array.isArray(asStore.classes) || !Array.isArray(asStore.students)) {
      return {
        ok: false,
        error: 'Dữ liệu thiếu danh sách lớp học (classes) hoặc học viên (students).',
      };
    }

    const hydrated: OceanStore = {
      ...prevStore,
      ...asStore,
      dataVersion: DATA_VERSION,
      storageKey: 'oceanEdu.v1',
      rev: typeof asStore.rev === 'number' && Number.isFinite(asStore.rev) ? asStore.rev : prevStore.rev,
      settings: { ...prevStore.settings, ...(asStore.settings || {}) },
      photoArchive: { ...prevStore.photoArchive, ...(asStore.photoArchive || {}) },
      accounts:
        Array.isArray(asStore.accounts) && asStore.accounts.length > 0
          ? asStore.accounts
          : prevStore.accounts,
      curriculums:
        Array.isArray(asStore.curriculums) && asStore.curriculums.length > 0
          ? asStore.curriculums
          : prevStore.curriculums,
      classes: asStore.classes,
      students: asStore.students,
      sessionDates: asStore.sessionDates || prevStore.sessionDates,
      attendance: asStore.attendance || prevStore.attendance,
      careLogs: Array.isArray(asStore.careLogs) ? asStore.careLogs : prevStore.careLogs,
      holidays: Array.isArray(asStore.holidays) ? asStore.holidays : prevStore.holidays,
      auditLogs: Array.isArray(asStore.auditLogs) ? asStore.auditLogs : prevStore.auditLogs,
      snapshots: prevStore.snapshots,
    };

    return { ok: true, store: hydrated, remoteRev: hydrated.rev };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? `Lỗi cú pháp JSON: ${err.message}` : 'Không thể đọc JSON từ GitHub.',
    };
  }
}

// ---------- GitHub Contents API & Apps Script & Static Fetch ----------

function encodeRepoPath(path: string): string {
  return normalizeRepoPath(path)
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

function buildGithubHeaders(token: string, includeContentType = false): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
  };
  if (includeContentType) {
    headers['Content-Type'] = 'application/json';
  }
  if (token.trim()) {
    headers.Authorization = `Bearer ${token.trim()}`;
  }
  return headers;
}

async function fetchStaticRepoData(): Promise<PullResult> {
  try {
    const res = await fetch(`./data/ocean-edu-data.json?t=${Date.now()}`, {
      cache: 'no-store',
    });
    if (!res.ok) {
      return {
        ok: false,
        error: `Không tìm thấy ./data/ocean-edu-data.json (HTTP ${res.status}).`,
      };
    }
    const text = await res.text();
    if (!text.trim().startsWith('{')) {
      return {
        ok: false,
        error: 'Phản hồi từ ./data/ocean-edu-data.json không phải định dạng JSON.',
      };
    }
    return {
      ok: true,
      rawJson: text,
      sourceLabel: './data/ocean-edu-data.json',
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Không thể tải tệp dữ liệu tĩnh.',
    };
  }
}

export async function pullFromGitHubSource(config: GithubSyncConfig): Promise<PullResult> {
  // Mode 1: Google Apps Script Bridge
  if (config.mode === 'script') {
    const url = config.scriptUrl.trim();
    if (!url) {
      return { ok: false, error: 'Chưa nhập URL Google Apps Script.' };
    }
    try {
      const sep = url.includes('?') ? '&' : '?';
      const res = await fetch(`${url}${sep}t=${Date.now()}`, {
        method: 'GET',
        cache: 'no-store',
      });
      if (!res.ok) {
        return { ok: false, error: `Apps Script trả về HTTP ${res.status}.` };
      }
      const text = await res.text();
      return { ok: true, rawJson: text, sourceLabel: 'Google Apps Script' };
    } catch (err) {
      return {
        ok: false,
        error:
          err instanceof Error
            ? `Lỗi kết nối Apps Script: ${err.message}`
            : 'Không thể kết nối Google Apps Script.',
      };
    }
  }

  // Mode 2: GitHub Repository API (with fallback to raw.githubusercontent & static file)
  if (config.mode === 'github' && config.owner.trim() && config.repo.trim()) {
    const owner = config.owner.trim();
    const repo = config.repo.trim();
    const branch = config.branch.trim() || 'main';
    const filePath = normalizeRepoPath(config.filePath);
    const encodedPath = encodeRepoPath(filePath);
    const apiUrl = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}?ref=${encodeURIComponent(branch)}`;

    try {
      const res = await fetch(apiUrl, {
        method: 'GET',
        headers: buildGithubHeaders(config.token),
        cache: 'no-store',
      });

      if (res.ok) {
        const meta = (await res.json()) as {
          sha?: string;
          content?: string;
          encoding?: string;
          download_url?: string;
        };
        if (meta.content && meta.encoding === 'base64') {
          return {
            ok: true,
            rawJson: base64ToUtf8(meta.content),
            sha: meta.sha || '',
            sourceLabel: `GitHub ${owner}/${repo}@${branch}`,
          };
        }
        // Large files (>1MB) omit `content`; fetch via Git Blobs API or download_url
        if (meta.sha) {
          const blobRes = await fetch(
            `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/blobs/${meta.sha}`,
            {
              headers: buildGithubHeaders(config.token),
              cache: 'no-store',
            }
          );
          if (blobRes.ok) {
            const blob = (await blobRes.json()) as { content?: string; encoding?: string };
            if (blob.content && blob.encoding === 'base64') {
              return {
                ok: true,
                rawJson: base64ToUtf8(blob.content),
                sha: meta.sha,
                sourceLabel: `GitHub ${owner}/${repo}@${branch}`,
              };
            }
          }
        }
        if (meta.download_url) {
          const dlRes = await fetch(`${meta.download_url}?t=${Date.now()}`, { cache: 'no-store' });
          if (dlRes.ok) {
            return {
              ok: true,
              rawJson: await dlRes.text(),
              sha: meta.sha || '',
              sourceLabel: `GitHub ${owner}/${repo}@${branch}`,
            };
          }
        }
      }

      // If GitHub API returned 401/403 (rate limit or bad token) and no token, try raw URL
      if (!config.token.trim()) {
        const rawUrl = `https://raw.githubusercontent.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/${encodeURIComponent(branch)}/${encodedPath}?t=${Date.now()}`;
        const rawRes = await fetch(rawUrl, { cache: 'no-store' });
        if (rawRes.ok) {
          return {
            ok: true,
            rawJson: await rawRes.text(),
            sourceLabel: `GitHub Raw (${owner}/${repo})`,
          };
        }
      }

      // Fallback to same-origin static data on GitHub Pages
      const staticRes = await fetchStaticRepoData();
      if (staticRes.ok) return staticRes;

      if (res.status === 401) {
        return { ok: false, error: 'GitHub Token không hợp lệ hoặc đã hết hạn (HTTP 401).' };
      }
      if (res.status === 403) {
        return { ok: false, error: 'Token thiếu quyền đọc Contents hoặc vượt giới hạn API GitHub (HTTP 403).' };
      }
      if (res.status === 404) {
        return {
          ok: false,
          error: `Không tìm thấy tệp "${filePath}" trên ${owner}/${repo}@${branch} (nếu repo ở chế độ Private, hãy nhập GitHub Token).`,
        };
      }
      return { ok: false, error: `GitHub API trả về HTTP ${res.status}.` };
    } catch {
      // Network error on api.github.com -> fallback to same-origin static JSON
      const staticRes = await fetchStaticRepoData();
      if (staticRes.ok) return staticRes;
      return { ok: false, error: 'Không thể kết nối GitHub để tải dữ liệu.' };
    }
  }

  // Mode 3: Static same-origin JSON (`./data/ocean-edu-data.json`)
  return fetchStaticRepoData();
}

export async function pushToGitHubSource(
  config: GithubSyncConfig,
  store: OceanStore,
  opts?: { message?: string; forceOverwrite?: boolean }
): Promise<PushResult> {
  const serialized = serializeStoreForGitHub(store);

  // Mode 1: Google Apps Script Bridge
  if (config.mode === 'script') {
    const url = config.scriptUrl.trim();
    if (!url) {
      return { ok: false, error: 'Chưa cấu hình URL Google Apps Script.' };
    }
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          // text/plain avoids CORS preflight OPTIONS on Google Apps Script web apps
          'Content-Type': 'text/plain;charset=utf-8',
        },
        body: serialized,
      });
      if (!res.ok) {
        return { ok: false, error: `Apps Script từ chối lưu (HTTP ${res.status}).` };
      }
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error:
          err instanceof Error
            ? `Lỗi đẩy dữ liệu lên Apps Script: ${err.message}`
            : 'Không thể đẩy dữ liệu lên Apps Script.',
      };
    }
  }

  // Mode 2: GitHub Contents API
  if (config.mode !== 'github') {
    return {
      ok: false,
      error: 'Chế độ File tĩnh chỉ hỗ trợ đọc. Hãy chuyển sang GitHub Repository API và nhập Token để lưu trực tiếp.',
    };
  }

  const owner = config.owner.trim();
  const repo = config.repo.trim();
  const branch = config.branch.trim() || 'main';
  const filePath = normalizeRepoPath(config.filePath);
  const token = config.token.trim();

  if (!owner || !repo) {
    return { ok: false, error: 'Vui lòng nhập đầy đủ GitHub Owner và Tên Repository.' };
  }
  if (!token) {
    return {
      ok: false,
      error: 'Cần nhập GitHub Personal Access Token (quyền Contents: Read and write) để lưu dữ liệu lên GitHub.',
    };
  }

  const encodedPath = encodeRepoPath(filePath);
  const apiUrl = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}`;

  try {
    // Step 1: Fetch current file SHA on target branch
    let currentSha: string | undefined;
    const headRes = await fetch(`${apiUrl}?ref=${encodeURIComponent(branch)}`, {
      method: 'GET',
      headers: buildGithubHeaders(token),
      cache: 'no-store',
    });

    if (headRes.ok) {
      const meta = (await headRes.json()) as { sha?: string };
      currentSha = meta.sha;

      // Detect if someone else updated the repo since our last pull/push
      if (
        !opts?.forceOverwrite &&
        config.lastSha &&
        currentSha &&
        config.lastSha !== currentSha
      ) {
        return {
          ok: false,
          conflict: true,
          remoteSha: currentSha,
          error:
            'Dữ liệu trên GitHub đã thay đổi từ thiết bị khác. Hãy nhấn "Tải từ GitHub" trước hoặc chọn "Ghi đè lên GitHub".',
        };
      }
    } else if (headRes.status === 401) {
      return { ok: false, error: 'GitHub Token không hợp lệ hoặc đã hết hạn (HTTP 401).' };
    } else if (headRes.status === 403) {
      return {
        ok: false,
        error: 'Token không đủ quyền ghi (hãy cấp quyền Repository → Contents: Read and write).',
      };
    } else if (headRes.status !== 404) {
      return { ok: false, error: `Không thể kiểm tra tệp trên GitHub (HTTP ${headRes.status}).` };
    }

    // Step 2: Commit updated UTF-8 Base64 JSON to GitHub
    const commitBody: Record<string, unknown> = {
      message: opts?.message?.trim() || `chore(data): save ocean-edu-data rev #${store.rev}`,
      content: utf8ToBase64(serialized),
      branch,
    };
    if (currentSha) {
      commitBody.sha = currentSha;
    }

    const putRes = await fetch(apiUrl, {
      method: 'PUT',
      headers: buildGithubHeaders(token, true),
      body: JSON.stringify(commitBody),
    });

    if (putRes.ok) {
      const result = (await putRes.json()) as {
        content?: { sha?: string };
        commit?: { html_url?: string };
      };
      return {
        ok: true,
        sha: result.content?.sha || '',
        commitUrl: result.commit?.html_url || '',
      };
    }

    if (putRes.status === 409 || putRes.status === 422) {
      return {
        ok: false,
        conflict: true,
        error:
          'Xung đột phiên bản (SHA) trên GitHub. Hãy nhấn "Tải từ GitHub" hoặc "Ghi đè lên GitHub".',
      };
    }
    if (putRes.status === 401) {
      return { ok: false, error: 'GitHub Token không hợp lệ hoặc đã hết hạn (HTTP 401).' };
    }
    if (putRes.status === 403) {
      return {
        ok: false,
        error: 'Token thiếu quyền ghi Contents: Read and write cho repository này (HTTP 403).',
      };
    }
    if (putRes.status === 404) {
      return {
        ok: false,
        error: `Không tìm thấy repository ${owner}/${repo} hoặc nhánh "${branch}" (HTTP 404).`,
      };
    }

    let detail = '';
    try {
      const errJson = (await putRes.json()) as { message?: string };
      if (errJson.message) detail = ` (${errJson.message})`;
    } catch {
      // ignore
    }
    return { ok: false, error: `Lưu lên GitHub thất bại — HTTP ${putRes.status}${detail}.` };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? `Lỗi mạng khi lưu lên GitHub: ${err.message}`
          : 'Không thể kết nối GitHub API.',
    };
  }
}
