import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { assetDataUrl, bytesToBase64 } from '../lib/integrity';
import { localDatabase } from '../lib/db';
import { PackageError, STORAGE_QUOTA_BYTES, validateGameResult } from '../lib/package';
import type { GameResult, JsonValue, PackagePayload, PermissionGrant, RuntimeContext, RuntimeError, RuntimeState } from '../types/game';

const PROTOCOL = 'brain-game/1';

export interface CompletionMetadata {
  attemptId: string;
  sessionId: string;
  startedAt: string;
}

export interface SandboxHandle {
  start: (settings?: Record<string, string | number | boolean | null>) => Promise<void>;
  pause: () => Promise<void>;
  resume: () => Promise<void>;
  restart: (settings?: Record<string, string | number | boolean | null>) => Promise<void>;
  exit: (reason?: 'user' | 'shell' | 'error' | 'update') => Promise<void>;
}

interface SandboxedGameProps {
  package: PackagePayload;
  installationId: string;
  storageNamespace?: string;
  granted: PermissionGrant;
  colorScheme: 'light' | 'dark';
  reducedMotion: boolean;
  audioEnabled: boolean;
  onStateChange?: (state: RuntimeState) => void;
  onComplete?: (result: GameResult, metadata: CompletionMetadata) => void;
  onError?: (error: RuntimeError) => void;
  onExit?: () => void;
  onLog?: (message: string) => void;
  className?: string;
}

type PendingCommand = { resolve: () => void; reject: (error: Error) => void; timeout: number };

function bootstrapDocument(sessionId: string): string {
  const bootstrap = String.raw`
(() => {
  const sessionId = __SESSION_ID__;
  const handlers = new Map();
  const pending = new Map();
  const assets = new Map();
  let sequence = 0;
  let readySent = false;
  let completed = false;
  let context;

  function post(name, payload = {}, id) {
    window.parent.postMessage({ protocol: 'brain-game/1', sessionId, name, id, payload }, '*');
  }
  function failure(code, message) {
    const error = new Error(message);
    error.code = code;
    return error;
  }
  function request(kind, payload, abortSignal) {
    const id = 'request-' + (++sequence);
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      if (abortSignal) abortSignal.addEventListener('abort', () => post('network-abort', {}, id), { once: true });
      post(kind, payload, id);
    });
  }
  function response(message) {
    const request = pending.get(message.id);
    if (!request) return;
    pending.delete(message.id);
    if (message.payload.ok) request.resolve(message.payload.value);
    else request.reject(failure(message.payload.error.code, message.payload.error.message));
  }
  function validKey(key) {
    if (typeof key !== 'string' || key.length < 1 || key.length > 128 || /[\x00-\x1f]/.test(key)) {
      throw failure('STORAGE_INVALID_VALUE', 'Storage keys must contain 1–128 printable characters.');
    }
  }
  function validValue(value) {
    const serialized = JSON.stringify(value);
    if (serialized === undefined) throw failure('STORAGE_INVALID_VALUE', 'Storage values must be JSON-serializable.');
    JSON.parse(serialized);
  }

  window.brainGame = {
    get context() { return context; },
    on(name, handler) {
      if (!['start', 'pause', 'resume', 'restart', 'exit'].includes(name)) throw failure('LIFECYCLE_ERROR', 'Unknown lifecycle event.');
      if (handlers.has(name)) throw failure('LIFECYCLE_ERROR', 'A handler is already registered for ' + name + '.');
      handlers.set(name, handler);
      return () => handlers.delete(name);
    },
    ready() {
      if (readySent) throw failure('LIFECYCLE_ERROR', 'ready() may only be called once.');
      readySent = true;
      post('ready');
    },
    complete(result) {
      if (completed) throw failure('SESSION_ENDED', 'This attempt has already completed.');
      completed = true;
      post('complete', result);
    },
    requestExit(reason) { post('request-exit', { reason }); },
    reportError(error) { post('game-error', error); },
    assetUrl(path) {
      if (!assets.has(path)) throw failure('ASSET_NOT_DECLARED', 'Asset is not declared: ' + path);
      return assets.get(path);
    },
    storage: {
      async get(key) { validKey(key); return request('storage', { operation: 'get', key }); },
      async set(key, value) { validKey(key); validValue(value); await request('storage', { operation: 'set', key, value }); },
      async remove(key) { validKey(key); await request('storage', { operation: 'remove', key }); },
      async keys() { return request('storage', { operation: 'keys' }); },
      async clear() { await request('storage', { operation: 'clear' }); },
    },
    network: {
      async fetch(url, options = {}) {
        if (options.signal?.aborted) throw new DOMException('The request was aborted.', 'AbortError');
        const response = await request('network', { url, method: options.method, headers: options.headers, body: options.body }, options.signal);
        return {
          ok: response.ok,
          status: response.status,
          headers: response.headers,
          async text() { return response.body; },
          async json() { return JSON.parse(response.body); },
        };
      },
    },
  };

  window.addEventListener('message', (event) => {
    const message = event.data;
    if (!message || message.protocol !== 'brain-game/1' || message.sessionId !== sessionId) return;
    if (message.name === 'storage-result' || message.name === 'network-result') {
      response(message);
      return;
    }
    if (message.name === 'init') {
      context = Object.freeze(message.payload.context);
      for (const [path, url] of Object.entries(message.payload.assets)) assets.set(path, url);
      const script = document.createElement('script');
      script.type = 'module';
      const binary = atob(message.payload.entry);
      const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
      script.textContent = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
      script.onerror = () => post('game-error', { code: 'GAME_ERROR', message: 'The game entry point could not be loaded.' });
      document.head.appendChild(script);
      return;
    }
    if (message.name === 'settings') {
      if (!context) return;
      context = Object.freeze(Object.assign({}, context, message.payload || {}));
      return;
    }
    if (message.name === 'command') {
      if (message.payload && (message.payload.name === 'start' || message.payload.name === 'restart')) completed = false;
      const handler = handlers.get(message.payload.name);
      if (!handler) {
        post('command-result', { ok: false, error: { code: 'LIFECYCLE_ERROR', message: 'No handler registered for ' + message.payload.name + '.' } }, message.id);
        return;
      }
      Promise.resolve().then(() => handler(message.payload.payload)).then(
        () => post('command-result', { ok: true }, message.id),
        (error) => post('command-result', { ok: false, error: { code: 'GAME_ERROR', message: error?.message || 'Lifecycle command failed.' } }, message.id),
      );
    }
  });
  window.addEventListener('error', (event) => post('game-error', { code: 'GAME_ERROR', message: event.message || 'Uncaught game error.' }));
  window.addEventListener('unhandledrejection', (event) => post('game-error', { code: 'GAME_ERROR', message: event.reason?.message || 'Unhandled game promise rejection.' }));
  post('boot');
})();`;
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline' data:; img-src data:; media-src data:; font-src data:; connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'"><style>html,body{margin:0;width:100%;height:100%;overflow:hidden}body{background:transparent}#game-root{width:100%;height:100%}</style></head><body><div id="game-root"></div><script>${bootstrap.replace('__SESSION_ID__', JSON.stringify(sessionId))}</script></body></html>`;
}

function errorInfo(error: unknown, fallback = 'GAME_ERROR'): RuntimeError {
  if (error instanceof PackageError) return { code: error.code, message: error.message };
  if (error instanceof Error) return { code: (error as Error & { code?: string }).code ?? fallback, message: error.message };
  return { code: fallback, message: 'The game encountered an unknown error.' };
}

function validateJsonValue(value: unknown): asserts value is JsonValue {
  const serialized = JSON.stringify(value);
  if (serialized === undefined) throw new PackageError('STORAGE_INVALID_VALUE', 'Storage values must be JSON-serializable.');
}

export const SandboxedGame = forwardRef<SandboxHandle, SandboxedGameProps>(function SandboxedGame(props, ref) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [sessionId] = useState(() => crypto.randomUUID());
  const sessionRef = useRef({ attemptId: '', startedAt: '' });
  const stateRef = useRef<RuntimeState>('loading');
  const commands = useRef(new Map<string, PendingCommand>());
  const networkControllers = useRef(new Map<string, AbortController>());
  const propsRef = useRef(props);
  propsRef.current = props;
  const srcDoc = useMemo(() => bootstrapDocument(sessionId), [sessionId]);
  const audioReady = useRef(false);

  function changeState(state: RuntimeState) {
    stateRef.current = state;
    propsRef.current.onStateChange?.(state);
  }

  function fail(error: unknown) {
    const info = errorInfo(error);
    changeState('error');
    propsRef.current.onError?.(info);
  }

  function send(name: string, payload: unknown = {}, id?: string) {
    iframeRef.current?.contentWindow?.postMessage({ protocol: PROTOCOL, sessionId, name, id, payload }, '*');
  }

  function command(name: string, payload: unknown): Promise<void> {
    if (stateRef.current === 'terminated' || stateRef.current === 'error') return Promise.reject(new PackageError('SESSION_ENDED', 'This game session has ended.'));
    const id = crypto.randomUUID();
    propsRef.current.onLog?.(`${name} command sent`);
    return new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => {
        commands.current.delete(id);
        reject(new PackageError('COMMAND_TIMEOUT', `${name} did not complete within five seconds.`));
      }, 5000);
      commands.current.set(id, { resolve, reject, timeout });
      send('command', { name, payload }, id);
    });
  }

  useImperativeHandle(ref, () => ({
    async start(settings = {}) {
      const attemptId = crypto.randomUUID();
      sessionRef.current = { attemptId, startedAt: new Date().toISOString() };
      changeState('running');
      await command('start', { attemptId, seed: crypto.randomUUID(), settings });
    },
    async pause() {
      changeState('paused');
      await command('pause', {});
    },
    async resume() {
      changeState('running');
      await command('resume', {});
    },
    async restart(settings = {}) {
      const attemptId = crypto.randomUUID();
      sessionRef.current = { attemptId, startedAt: new Date().toISOString() };
      changeState('running');
      await command('restart', { attemptId, seed: crypto.randomUUID(), settings });
    },
    async exit(reason = 'user') {
      if (stateRef.current === 'loading') {
        changeState('terminated');
        propsRef.current.onExit?.();
        return;
      }
      changeState('exiting');
      await command('exit', { reason }).catch(() => undefined);
      changeState('terminated');
      propsRef.current.onExit?.();
    },
  }), []);

  useEffect(() => {
    const loadTimeout = window.setTimeout(() => {
      if (stateRef.current === 'loading') fail(new PackageError('LOAD_TIMEOUT', 'The game did not become ready within 30 seconds.'));
    }, 30000);

    async function storageRequest(payload: { operation: string; key?: string; value?: JsonValue }): Promise<JsonValue | undefined> {
      const manifest = propsRef.current.package.manifest;
      if (!propsRef.current.granted.storage || !manifest.permissions?.storage) throw new PackageError('PERMISSION_DENIED', 'Isolated storage permission is denied.');
      const gameId = propsRef.current.storageNamespace ?? manifest.id;
      const key = payload.key;
      switch (payload.operation) {
        case 'get':
          if (!key) throw new PackageError('STORAGE_INVALID_VALUE', 'A storage key is required.');
          return localDatabase.readGameValue(gameId, key);
        case 'set': {
          if (!key) throw new PackageError('STORAGE_INVALID_VALUE', 'A storage key is required.');
          validateJsonValue(payload.value);
          const keys = await localDatabase.listGameKeys(gameId);
          let used = 0;
          for (const existingKey of keys) {
            const value = await localDatabase.readGameValue(gameId, existingKey);
            used += new TextEncoder().encode(JSON.stringify(value)).byteLength;
          }
          const prior = await localDatabase.readGameValue(gameId, key);
          used -= new TextEncoder().encode(JSON.stringify(prior)).byteLength;
          used += new TextEncoder().encode(JSON.stringify(payload.value)).byteLength;
          if (used > STORAGE_QUOTA_BYTES) throw new PackageError('STORAGE_QUOTA_EXCEEDED', 'This game has reached its 1 MB storage quota.');
          await localDatabase.writeGameValue(gameId, key, payload.value as JsonValue);
          return undefined;
        }
        case 'remove':
          if (!key) throw new PackageError('STORAGE_INVALID_VALUE', 'A storage key is required.');
          await localDatabase.removeGameValue(gameId, key);
          return undefined;
        case 'keys': return localDatabase.listGameKeys(gameId);
        case 'clear':
          await localDatabase.clearGameStorage(gameId);
          return undefined;
        default: throw new PackageError('STORAGE_INVALID_VALUE', 'Unknown storage operation.');
      }
    }

    async function networkRequest(requestId: string, payload: { url: string; method?: 'GET' | 'POST'; headers?: Record<string, string>; body?: string }) {
      const url = new URL(payload.url);
      const hosts = propsRef.current.granted.networkHosts;
      if (!propsRef.current.package.manifest.permissions?.network || hosts.length === 0) throw new PackageError('NETWORK_DISABLED', 'Network access is disabled for this game.');
      if (url.protocol !== 'https:' || url.port && url.port !== '443' || !hosts.includes(url.hostname)) throw new PackageError('NETWORK_HOST_DENIED', `Network host is not approved: ${url.hostname}`);
      const controller = new AbortController();
      networkControllers.current.set(requestId, controller);
      const timeout = window.setTimeout(() => controller.abort(), 15000);
      try {
        const response = await fetch(url, {
          method: payload.method ?? 'GET',
          headers: payload.headers,
          body: payload.body,
          credentials: 'omit',
          redirect: 'error',
          signal: controller.signal,
        });
        const body = await response.text();
        if (new TextEncoder().encode(body).byteLength > 1_048_576) throw new PackageError('NETWORK_UNAVAILABLE', 'The response exceeded the 1 MB network response limit.');
        const headers: Record<string, string> = {};
        response.headers.forEach((value, key) => { headers[key] = value; });
        return { ok: response.ok, status: response.status, headers, body };
      } finally {
        window.clearTimeout(timeout);
        networkControllers.current.delete(requestId);
      }
    }

    function onMessage(event: MessageEvent) {
      if (event.source !== iframeRef.current?.contentWindow) return;
      const message = event.data;
      if (!message || message.protocol !== PROTOCOL || message.sessionId !== sessionId) return;
      const { name, id, payload } = message;
      if (name === 'boot') {
        const context: RuntimeContext = {
          gameId: props.package.manifest.id,
          gameVersion: props.package.manifest.version,
          installationId: props.installationId,
          sessionId,
          locale: navigator.language,
          colorScheme: props.colorScheme,
          reducedMotion: props.reducedMotion,
          audioEnabled: props.audioEnabled,
          storageQuotaBytes: STORAGE_QUOTA_BYTES,
          networkHosts: props.granted.networkHosts,
        };
        const assets = Object.fromEntries(props.package.assets.map((asset) => [asset.path, assetDataUrl(asset.type, asset.bytes)]));
        send('init', { context, assets, entry: bytesToBase64(new TextEncoder().encode(props.package.entry)) });
      } else if (name === 'ready') {
        window.clearTimeout(loadTimeout);
        changeState('ready');
        propsRef.current.onLog?.('Game ready');
      } else if (name === 'complete') {
        if (stateRef.current !== 'running') return fail(new PackageError('LIFECYCLE_ERROR', 'A result arrived outside a running attempt.'));
        try {
          const result = validateGameResult(payload, propsRef.current.package.manifest);
          changeState('completed');
          propsRef.current.onLog?.('Attempt completed');
          propsRef.current.onComplete?.(result, { ...sessionRef.current, sessionId });
        } catch (error) {
          fail(error);
        }
      } else if (name === 'request-exit') {
        void (async () => {
          changeState('exiting');
          await command('exit', { reason: 'user' }).catch(() => undefined);
          changeState('terminated');
          propsRef.current.onExit?.();
        })();
      } else if (name === 'game-error') {
        fail(new PackageError(payload?.code ?? 'GAME_ERROR', payload?.message ?? 'The game reported an error.'));
      } else if (name === 'command-result') {
        const pending = commands.current.get(id);
        if (!pending) return;
        commands.current.delete(id);
        window.clearTimeout(pending.timeout);
        if (payload.ok) {
          propsRef.current.onLog?.('Lifecycle command completed');
          pending.resolve();
        } else {
          const error = new PackageError(payload.error?.code ?? 'GAME_ERROR', payload.error?.message ?? 'Lifecycle command failed.');
          pending.reject(error);
          fail(error);
        }
      } else if (name === 'storage' || name === 'network') {
        const handler = name === 'storage' ? storageRequest(payload) : networkRequest(id, payload);
        void Promise.resolve(handler).then(
          (value) => {
            propsRef.current.onLog?.(`${name === 'storage' ? `Storage ${payload.operation}` : 'Network request'} completed`);
            send(`${name}-result`, { ok: true, value }, id);
          },
          (error) => {
            const info = errorInfo(error);
            propsRef.current.onLog?.(`${name === 'storage' ? 'Storage' : 'Network request'} failed: ${info.code}`);
            send(`${name}-result`, { ok: false, error: info }, id);
          },
        );
      } else if (name === 'network-abort') {
        networkControllers.current.get(id)?.abort();
      }
    }
    window.addEventListener('message', onMessage);
    return () => {
      window.clearTimeout(loadTimeout);
      window.removeEventListener('message', onMessage);
      for (const pending of commands.current.values()) {
        window.clearTimeout(pending.timeout);
        pending.reject(new PackageError('SESSION_ENDED', 'The game session ended.'));
      }
      commands.current.clear();
      for (const controller of networkControllers.current.values()) controller.abort();
      networkControllers.current.clear();
    };
  }, [sessionId]);

  useEffect(() => {
    if (!audioReady.current) {
      audioReady.current = true;
      return;
    }
    send('settings', { audioEnabled: props.audioEnabled });
  }, [props.audioEnabled, sessionId]);

  return <iframe ref={iframeRef} srcDoc={srcDoc} sandbox="allow-scripts" title={`${props.package.manifest.name} game sandbox`} className={props.className ?? 'game-frame'} tabIndex={0} />;
});
