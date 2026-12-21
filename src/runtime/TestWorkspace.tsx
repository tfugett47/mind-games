import { Check, Clipboard, Download, Pause, Play, RotateCcw, Square, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ResultContent } from '../components/Ui';
import { localDatabase } from '../lib/db';
import { useApp } from '../state/AppContext';
import type { GameResult, PackageCandidate, PermissionGrant, RuntimeError, RuntimeState } from '../types/game';
import { SandboxedGame, type SandboxHandle } from './SandboxedGame';

const VIEWPORTS = {
  minimum: { label: 'Minimum declared', width: 0, height: 0 },
  phone: { label: 'Phone portrait', width: 390, height: 700 },
  landscape: { label: 'Phone landscape', width: 740, height: 390 },
  tablet: { label: 'Tablet', width: 768, height: 900 },
  desktop: { label: 'Desktop', width: 1100, height: 700 },
};

export function TestWorkspace({ candidate, onInstall, onClose }: { candidate: PackageCandidate; onInstall: () => void; onClose: () => void }) {
  const { preferences, notify } = useApp();
  const runtime = useRef<SandboxHandle>(null);
  const [state, setState] = useState<RuntimeState>('loading');
  const [result, setResult] = useState<GameResult>();
  const [error, setError] = useState<RuntimeError>();
  const [logs, setLogs] = useState<string[]>([]);
  const [viewport, setViewport] = useState<keyof typeof VIEWPORTS>('minimum');
  const [sessionKey, setSessionKey] = useState(0);
  const [options, setOptions] = useState({
    colorScheme: preferences.theme,
    reducedMotion: false,
    audioEnabled: preferences.audioEnabled,
    granted: {
      storage: Boolean(candidate.manifest.permissions?.storage),
      networkHosts: candidate.manifest.permissions?.network?.hosts ?? [],
    } as PermissionGrant,
  });
  const namespace = `test:${candidate.manifest.id}`;

  useEffect(() => () => {
    void localDatabase.clearGameStorage(namespace);
  }, [namespace]);

  function log(message: string) {
    setLogs((current) => [...current.slice(-99), `${new Date().toLocaleTimeString()}  ${message}`]);
  }

  function reload(patch: Partial<typeof options>) {
    setOptions((current) => ({ ...current, ...patch }));
    setSessionKey((key) => key + 1);
    setResult(undefined);
    setError(undefined);
    setState('loading');
    log('Test session reloaded');
  }

  async function command(action: 'start' | 'pause' | 'resume' | 'restart' | 'exit') {
    try {
      setResult(undefined);
      await runtime.current?.[action]();
    } catch (caught) {
      setError({ code: 'COMMAND_TIMEOUT', message: caught instanceof Error ? caught.message : 'Lifecycle command failed.' });
    }
  }

  const size = VIEWPORTS[viewport];
  const width = size.width || candidate.manifest.display.minimumViewport.width;
  const height = size.height || candidate.manifest.display.minimumViewport.height;

  return <div className="test-workspace">
    <div className="test-heading"><div><span className="badge badge-warning">TEST SESSION</span><h2>{candidate.manifest.name} <small>v{candidate.manifest.version}</small></h2><p>Real sandbox · isolated test storage · no personal bests or player history</p></div><button className="button button-secondary" onClick={onClose}><X size={18} />Close test</button></div>
    <div className="test-toolbar" aria-label="Lifecycle test controls">
      <button className="button button-primary" onClick={() => void command('start')} disabled={state !== 'ready'}><Play size={16} />Start</button>
      <button className="button button-secondary" onClick={() => void command('pause')} disabled={state !== 'running'}><Pause size={16} />Pause</button>
      <button className="button button-secondary" onClick={() => void command('resume')} disabled={state !== 'paused'}><Play size={16} />Resume</button>
      <button className="button button-secondary" onClick={() => void command('restart')} disabled={!['running', 'paused', 'completed'].includes(state)}><RotateCcw size={16} />Restart</button>
      <button className="button button-secondary" onClick={() => void command('exit')} disabled={['terminated', 'exiting'].includes(state)}><Square size={16} />Exit</button>
      <span className="runtime-state"><i className={`state-dot state-${state}`} />{state}</span>
    </div>
    <div className="test-layout">
      <div className="test-stage-panel">
        <div className="test-stage-controls"><select value={viewport} onChange={(event) => setViewport(event.target.value as keyof typeof VIEWPORTS)} aria-label="Test viewport">{Object.entries(VIEWPORTS).map(([key, item]) => <option value={key} key={key}>{item.label}</option>)}</select><code>{width} × {height}</code></div>
        <div className="test-device-scroll"><div className="test-viewport" style={{ width, height }}>
          <SandboxedGame key={sessionKey} ref={runtime} package={candidate} installationId="test-installation" storageNamespace={namespace} granted={options.granted} colorScheme={options.colorScheme} reducedMotion={options.reducedMotion} audioEnabled={options.audioEnabled} onStateChange={setState} onComplete={(value) => { setResult(value); log('Valid result received; personal best unchanged'); }} onError={(value) => { setError(value); log(`${value.code}: ${value.message}`); }} onLog={log} onExit={() => log('Test session exited')} />
          {state === 'loading' && <div className="runtime-overlay"><span className="spinner" /><strong>Loading sandbox</strong></div>}
        </div></div>
        {error && <div className="test-error" role="alert"><strong>{error.code}</strong><p>{error.message}</p><button onClick={() => reload({})}>Reload test</button></div>}
      </div>
      <aside className="test-sidebar">
        <section><h3>Environment</h3><label>Color scheme<select value={options.colorScheme} onChange={(event) => reload({ colorScheme: event.target.value as 'light' | 'dark' })}><option value="dark">Dark</option><option value="light">Light</option></select></label><label className="check-row"><input type="checkbox" checked={options.reducedMotion} onChange={(event) => reload({ reducedMotion: event.target.checked })} />Reduced motion</label><label className="check-row"><input type="checkbox" checked={options.audioEnabled} onChange={(event) => reload({ audioEnabled: event.target.checked })} />Audio enabled</label></section>
        <section><h3>Permission simulation</h3>{candidate.manifest.permissions?.storage ? <label className="check-row"><input type="checkbox" checked={options.granted.storage} onChange={(event) => reload({ granted: { ...options.granted, storage: event.target.checked } })} />Storage allowed</label> : <p>No storage requested.</p>}{candidate.manifest.permissions?.network ? <label className="check-row"><input type="checkbox" checked={options.granted.networkHosts.length > 0} onChange={(event) => reload({ granted: { ...options.granted, networkHosts: event.target.checked ? candidate.manifest.permissions?.network?.hosts ?? [] : [] } })} />Declared hosts allowed</label> : <p>Network off by default.</p>}<button className="button button-quiet" onClick={() => reload({ granted: { storage: false, networkHosts: [] } })}>Simulate offline & deny all</button></section>
        <section><h3>Results</h3>{result ? <><ResultContent result={result} manifest={candidate.manifest} /><div className="test-result-note"><Check size={15} />Personal best not updated</div></> : <p className="muted">Complete an attempt to inspect its game-specific result.</p>}</section>
      </aside>
    </div>
    <section className="events-panel"><div className="section-heading"><h3>Events and errors</h3><div><button className="button button-quiet" onClick={() => setLogs([])}>Clear log</button><button className="button button-quiet" onClick={() => { void navigator.clipboard.writeText(logs.join('\n')); notify('Diagnostic log copied.'); }}><Clipboard size={15} />Copy summary</button></div></div><pre>{logs.length ? logs.join('\n') : 'Lifecycle and API events will appear here.'}</pre></section>
    <div className="test-footer"><span>Validation on this device is preparatory. Marketplace review is separate.</span><button className="button button-primary" onClick={onInstall}><Download size={17} />Review and install this version</button></div>
  </div>;
}
