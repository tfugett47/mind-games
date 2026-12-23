import { AlertCircle, Database, Globe2, Inbox, X } from 'lucide-react';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { GameManifest, GameResult, PermissionGrant } from '../types/game';
import { formatDuration, statLabel } from '../lib/format';

export function PageHeading({ eyebrow, title, description, actions }: { eyebrow?: string; title: string; description?: string; actions?: ReactNode }) {
  return <div className="page-heading"><div>{eyebrow && <p className="eyebrow">{eyebrow}</p>}<h1>{title}</h1>{description && <p>{description}</p>}</div>{actions && <div className="heading-actions">{actions}</div>}</div>;
}

export function EmptyState({ title, description, children }: { title: string; description: string; children?: ReactNode }) {
  return <div className="empty-state"><Inbox size={34} /><h2>{title}</h2><p>{description}</p>{children && <div className="empty-actions">{children}</div>}</div>;
}

export function Spinner({ label }: { label: string }) {
  return <div className="spinner-wrap" role="status"><span className="spinner" /><span>{label}</span></div>;
}

export function ErrorNotice({ title = 'Something went wrong', children }: { title?: string; children: ReactNode }) {
  return <div className="notice notice-error" role="alert"><AlertCircle size={21} /><div><strong>{title}</strong><div>{children}</div></div></div>;
}

export function ProgressBar({ value, label }: { value?: number; label: string }) {
  return <div className="progress-wrap"><div className="progress-track" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}><span style={{ width: `${value ?? 35}%` }} className={value === undefined ? 'indeterminate' : ''} /></div><span>{label}{value !== undefined ? ` · ${Math.round(value)}%` : ''}</span></div>;
}

export function PermissionList({ manifest, granted }: { manifest: GameManifest; granted?: PermissionGrant }) {
  return (
    <div className="permission-list">
      <div className="permission-row"><Database size={20} /><div><strong>Isolated storage</strong><p>{manifest.permissions?.storage?.reason ?? 'Not requested. The game cannot persist game-owned data.'}</p>{granted && manifest.permissions?.storage && <span className={granted.storage ? 'permission-on' : 'permission-off'}>{granted.storage ? 'Allowed' : 'Denied'}</span>}</div></div>
      <div className="permission-row"><Globe2 size={20} /><div><strong>Network access</strong><p>{manifest.permissions?.network?.reason ?? 'Not requested. All game-originated network requests are blocked.'}</p>{manifest.permissions?.network?.hosts.map((host) => <code className="host-chip" key={host}>{host}{granted && !granted.networkHosts.includes(host) ? ' · denied' : ''}</code>)}</div></div>
    </div>
  );
}

export function Dialog({ title, children, onClose, wide = false }: { title: string; children: ReactNode; onClose: () => void; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, []);
  return <dialog ref={ref} className={`dialog ${wide ? 'dialog-wide' : ''}`} onCancel={(event) => { event.preventDefault(); onClose(); }} aria-label={title}><div className="dialog-heading"><h2>{title}</h2><button className="icon-button" onClick={onClose} aria-label="Close dialog"><X size={20} /></button></div>{children}</dialog>;
}

export function PermissionDialog({ manifest, title, confirmLabel, initial, onConfirm, onClose }: { manifest: GameManifest; title: string; confirmLabel: string; initial?: PermissionGrant; onConfirm: (grant: PermissionGrant) => void; onClose: () => void }) {
  const [storage, setStorage] = useState(initial?.storage ?? Boolean(manifest.permissions?.storage));
  const [network, setNetwork] = useState(initial ? initial.networkHosts.length > 0 : Boolean(manifest.permissions?.network));
  return (
    <Dialog title={title} onClose={onClose}>
      <p className="dialog-intro">Review exactly what this package can do. Permissions apply only to <code>{manifest.id}</code>.</p>
      <div className="source-summary"><span>{manifest.version}</span><span>{manifest.license}</span><span>{manifest.source.url.replace('https://', '')}</span></div>
      <div className="permission-choice"><div><strong>Isolated storage</strong><p>{manifest.permissions?.storage?.reason ?? 'Not requested by this game.'}</p></div>{manifest.permissions?.storage && <button className={`toggle ${storage ? 'on' : ''}`} onClick={() => setStorage(!storage)} role="switch" aria-checked={storage} aria-label="Allow isolated storage"><span /></button>}</div>
      <div className="permission-choice"><div><strong>Network access</strong><p>{manifest.permissions?.network?.reason ?? 'Not requested. Network remains off.'}</p>{manifest.permissions?.network?.hosts.map((host) => <code className="host-chip" key={host}>{host}</code>)}</div>{manifest.permissions?.network && <button className={`toggle ${network ? 'on' : ''}`} onClick={() => setNetwork(!network)} role="switch" aria-checked={network} aria-label="Allow declared network hosts"><span /></button>}</div>
      <div className="dialog-actions"><button className="button button-secondary" onClick={onClose}>Cancel</button><button className="button button-primary" onClick={() => onConfirm({ storage, networkHosts: network ? manifest.permissions?.network?.hosts ?? [] : [] })}>{confirmLabel}</button></div>
    </Dialog>
  );
}

export function ResultContent({ result, manifest, showStats = true }: { result: GameResult; manifest: GameManifest; showStats?: boolean }) {
  return (
    <div className="result-content">
      <div className="result-meta"><span>{result.mode ?? 'standard'} mode</span><span>{formatDuration(result.durationMs)} active play</span></div>
      {manifest.score && result.score && <div className="result-score"><span>{manifest.score.label}</span><strong>{result.score.value.toLocaleString()} <small>{manifest.score.unit}</small></strong></div>}
      <div className="score-lines">{result.lines.map((line) => <div className="score-line" key={line.id}><div><strong>{line.label}</strong>{line.calculation && <span>{line.calculation}</span>}</div><b>{typeof line.value === 'number' ? line.value.toLocaleString() : line.value}</b></div>)}</div>
      {showStats && result.stats && Object.keys(result.stats).length > 0 && <div className="stats-grid">{Object.entries(result.stats).map(([key, value]) => <div key={key}><span>{statLabel(key)}</span><strong>{String(value)}</strong></div>)}</div>}
    </div>
  );
}
