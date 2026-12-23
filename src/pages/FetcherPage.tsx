import { AlertTriangle, ArrowRight, Check, CheckCircle2, ChevronRight, Code2, Download, ExternalLink, FileArchive, GitFork as GithubIcon, LoaderCircle, LockKeyhole, PackageCheck, Search, ShieldAlert, TestTube2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ErrorNotice, PageHeading, PermissionDialog, PermissionList, ProgressBar } from '../components/Ui';
import { assetDataUrl } from '../lib/integrity';
import { fetchGitHubPackage } from '../lib/github';
import { packageFromLocalFiles } from '../lib/localPackage';
import { formatBytes, shortCommit } from '../lib/format';
import { compareVersions } from '../lib/semver';
import { useApp } from '../state/AppContext';
import { TestWorkspace } from '../runtime/TestWorkspace';
import type { PackageCandidate, PermissionGrant } from '../types/game';

type FetchPhase = 'idle' | 'metadata' | 'download' | 'ready';

export function FetcherPage() {
  const { preferences, addRecentFetch, getInstalled, installCandidate, notify } = useApp();
  const navigate = useNavigate();
  const [url, setUrl] = useState('');
  const [phase, setPhase] = useState<FetchPhase>('idle');
  const [candidate, setCandidate] = useState<PackageCandidate>();
  const [progress, setProgress] = useState<number>();
  const [error, setError] = useState<{ code: string; message: string; field?: string }>();
  const [testing, setTesting] = useState(false);
  const [reviewInstall, setReviewInstall] = useState(false);
  const [localZip, setLocalZip] = useState<File>();
  const [localRelease, setLocalRelease] = useState<File>();

  async function inspect(input = url) {
    setUrl(input);
    setPhase('metadata');
    setCandidate(undefined);
    setError(undefined);
    setProgress(undefined);
    try {
      const result = await fetchGitHubPackage(input, false, (received, total) => {
        setPhase('download');
        setProgress(total ? Math.min(100, received / total * 100) : undefined);
      });
      setCandidate(result);
      setPhase('ready');
      addRecentFetch(input);
    } catch (caught) {
      const value = caught as Error & { code?: string; field?: string };
      setError({ code: value.code ?? 'NETWORK_UNAVAILABLE', message: value.message ?? 'The package could not be inspected.', field: value.field });
      setPhase('idle');
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (url.trim()) void inspect();
  }

  async function inspectLocal() {
    if (!localZip) return;
    setPhase('download');
    setCandidate(undefined);
    setError(undefined);
    setProgress(undefined);
    try {
      const archive = new Uint8Array(await localZip.arrayBuffer());
      let releaseJson: unknown;
      if (localRelease) {
        try {
          releaseJson = JSON.parse(await localRelease.text()) as unknown;
        } catch {
          throw Object.assign(new Error('release.json is not valid JSON.'), { code: 'PACKAGE_INVALID', field: 'release.json' });
        }
      }
      const result = await packageFromLocalFiles(archive, releaseJson);
      setCandidate(result);
      setPhase('ready');
    } catch (caught) {
      const value = caught as Error & { code?: string; field?: string };
      setError({ code: value.code ?? 'PACKAGE_INVALID', message: value.message ?? 'The local package could not be inspected.', field: value.field });
      setPhase('idle');
    }
  }

  async function install(grant: PermissionGrant) {
    if (!candidate) return;
    await installCandidate(candidate, grant);
    setReviewInstall(false);
    setTesting(false);
    navigate(`/game/${encodeURIComponent(candidate.manifest.id)}`);
  }

  if (testing && candidate) return <TestWorkspace candidate={candidate} onInstall={() => setReviewInstall(true)} onClose={() => setTesting(false)} />;

  const installed = candidate ? getInstalled(candidate.manifest.id) : undefined;
  const comparison = candidate && installed ? compareVersions(candidate.manifest.version, installed.manifest.version) : 0;
  const sourceChanged = candidate && installed && candidate.source.repositoryUrl !== installed.installation.repositoryUrl;
  const icon = candidate?.assets.find((asset) => asset.path === candidate.manifest.icon);

  return <div className="fetcher-page">
    <PageHeading eyebrow="OPEN PACKAGE TOOLS" title="Fetch from GitHub" description="Test or install a game release from any public repository. Listed and unlisted games use the same validator, permissions, and sandbox." />
    <section className="fetch-card">
      <form onSubmit={submit}><label htmlFor="github-url">GitHub repository or release URL</label><div className="fetch-input"><GithubIcon size={21} /><input id="github-url" type="url" value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://github.com/maker/game" spellCheck={false} autoComplete="url" /><button className="button button-primary" disabled={!url.trim() || phase === 'metadata' || phase === 'download'}>{phase === 'metadata' || phase === 'download' ? <LoaderCircle className="spin" size={18} /> : <Search size={18} />}Inspect release</button></div><p>The selected release must contain <code>game.zip</code> and <code>release.json</code>. Private repositories and access tokens are not supported.</p></form>
      <div className="local-install"><h2>Install a local package</h2><p>Use this path when GitHub release downloads are blocked in the browser. Choose <code>game.zip</code>, and optionally the matching <code>release.json</code>.</p><label className="file-row">game.zip<input type="file" accept=".zip,application/zip" onChange={(event) => setLocalZip(event.target.files?.[0])} /></label><label className="file-row">release.json (optional)<input type="file" accept=".json,application/json" onChange={(event) => setLocalRelease(event.target.files?.[0])} /></label><button className="button button-secondary" type="button" disabled={!localZip || phase === 'metadata' || phase === 'download'} onClick={() => void inspectLocal()}>Inspect local package</button></div>
      {(phase === 'metadata' || phase === 'download') && <div className="fetch-progress"><div className="fetch-steps"><span className="complete"><Check size={15} />Read release metadata</span><span className={phase === 'download' ? 'active' : ''}><Download size={15} />Download and verify package</span><span><PackageCheck size={15} />Validate runtime contract</span></div><ProgressBar value={progress} label={phase === 'metadata' ? 'Reading release.json from GitHub' : 'Downloading game.zip and checking hashes'} /></div>}
      {error && <div className="validation-failure"><div className="validation-title"><ShieldAlert size={25} /><div><span>{error.code === 'NOT_FOUND' ? 'REPOSITORY OR RELEASE NOT FOUND' : 'BLOCKING VALIDATION ERROR'}</span><h2>{error.code === 'NOT_FOUND' ? 'Repository or release not found' : error.code}</h2></div></div><ErrorNotice title={error.code === 'NOT_FOUND' ? 'Repository or release not found' : error.field ? `Check ${error.field}` : 'Package inspection failed'}>{error.message}</ErrorNotice><p>{error.code === 'NOT_FOUND' ? 'Check the GitHub URL, or install a local package from this device instead.' : 'Correct the source and publish a new immutable release. This shell has no “run anyway” path around integrity, compatibility, or permission checks.'}</p><button className="button button-secondary" onClick={() => void inspect()}>Retry inspection</button></div>}
    </section>
    {!candidate && phase === 'idle' && !error && <>
      {preferences.recentFetches.length > 0 && <section className="recent-fetch-section"><h2>Recent repositories</h2>{preferences.recentFetches.map((item) => <button onClick={() => void inspect(item)} key={item}><GithubIcon size={18} /><span>{item.replace('https://github.com/', '')}</span><ChevronRight size={17} /></button>)}</section>}
      <div className="fetch-features"><div><LockKeyhole size={23} /><h3>Same sandbox</h3><p>Opaque-origin execution with no direct access to your profile, other games, or browser storage.</p></div><div><TestTube2 size={23} /><h3>Real lifecycle tests</h3><p>Start, pause, resume, restart, and exit with viewport and permission simulation.</p></div><div><PackageCheck size={23} /><h3>Verifiable packages</h3><p>Manifest, archive, entry point, assets, source commit, and hashes checked before play.</p></div></div>
    </>}
    {candidate && <section className="inspection-result">
      <div className="validation-success"><CheckCircle2 size={25} /><div><strong>Package valid for this shell</strong><p>Integrity and contract checks passed on this device.</p></div><span className="badge badge-warning">UNLISTED PACKAGE</span></div>
      <div className="candidate-summary">{icon ? <img src={assetDataUrl(icon.type, icon.bytes)} alt="" /> : <FileArchive size={44} />}<div><h2>{candidate.manifest.name}</h2><p>{candidate.manifest.summary}</p><span>{candidate.manifest.id}</span></div></div>
      <div className="candidate-specs"><div><span>Version</span><strong>{candidate.manifest.version}</strong></div><div><span>Contract</span><strong>{candidate.manifest.shell.contractVersion}</strong></div><div><span>Archive</span><strong>{formatBytes(candidate.release.artifact.sizeBytes)}</strong></div><div><span>License</span><strong>{candidate.manifest.license}</strong></div><div><span>Source</span><strong>{shortCommit(candidate.manifest.source.revision)}</strong></div></div>
      {installed && <div className={`notice ${sourceChanged ? 'notice-error' : ''}`}><AlertTriangle size={21} /><div><strong>{sourceChanged ? 'Source repository changed' : comparison > 0 ? 'Update candidate' : comparison === 0 ? 'This version is installed' : 'Older release selected'}</strong><p>{sourceChanged ? `${installed.installation.repositoryUrl} → ${candidate.source.repositoryUrl}. Installing will change the future update source while retaining game storage.` : `Installed ${installed.manifest.version} · Fetched ${candidate.manifest.version}. Testing never replaces the installed package.`}</p></div></div>}
      <div className="candidate-columns"><section><h3>Requested permissions</h3><PermissionList manifest={candidate.manifest} /></section><section><h3>Release source</h3><a href={candidate.source.releaseUrl} target="_blank" rel="noreferrer" className="source-link"><Code2 size={20} /><span><strong>{candidate.source.repositoryUrl.replace('https://github.com/', '')}</strong><small>Open GitHub release</small></span><ExternalLink size={16} /></a><p className="muted">This release is valid locally but has not been reviewed or endorsed by marketplace maintainers.</p></section></div>
      <div className="candidate-actions"><button className="button button-secondary" onClick={() => setCandidate(undefined)}>Clear</button><button className="button button-secondary" onClick={() => setTesting(true)}><TestTube2 size={18} />Test game</button><button className="button button-primary" onClick={() => setReviewInstall(true)}><Download size={18} />Review and install</button></div>
    </section>}
    <section className="submission-guide" id="package-requirements"><div><p className="eyebrow">READY TO SHARE?</p><h2>From repository to marketplace</h2><p>Local validation prepares a submission. Registry automation and maintainer review decide whether a release becomes a listed marketplace game.</p><ol><li><span>1</span>Publish open source, license, build instructions, and exact commit.</li><li><span>2</span>Attach matching <code>game.zip</code> and <code>release.json</code> files.</li><li><span>3</span>Test lifecycle, offline behavior, results, and phone viewports.</li><li><span>4</span>Submit the release record to the marketplace registry.</li></ol><Link to="/" className="text-link">Review marketplace preview listings <ArrowRight size={16} /></Link></div><div className="submission-checklist"><strong>Submission essentials</strong>{['OSI-approved open-source license', 'Original or properly licensed assets', 'No ads, accounts, purchases, or tracking', 'Network off unless explicitly justified', 'Explainable game-specific results'].map((item) => <span key={item}><Check size={16} />{item}</span>)}<button className="button button-secondary" onClick={() => notify('Registry contribution instructions will be linked when the public registry repository is published.')}><ExternalLink size={16} />Registry contribution guide</button></div></section>
    {reviewInstall && candidate && <PermissionDialog manifest={candidate.manifest} title={`Install ${candidate.manifest.name}?`} confirmLabel="Install direct package" initial={installed?.granted} onConfirm={(grant) => void install(grant)} onClose={() => setReviewInstall(false)} />}
  </div>;
}
