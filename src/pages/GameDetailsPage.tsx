import { ArrowLeft, Check, ChevronLeft, ChevronRight, Copy, Download, ExternalLink, Code2, Heart, HeartOff, History, Play, RefreshCw, RotateCcw, ShieldCheck, Star, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ReviewBadge } from '../components/GameCard';
import { Dialog, EmptyState, ErrorNotice, PermissionDialog, PermissionList, ProgressBar, ResultContent } from '../components/Ui';
import { fetchCatalogPackage } from '../lib/github';
import { fetchSameOriginPackage, isLocalPackageUrl, siblingReleaseUrl } from '../lib/localPackage';
import { formatBytes, formatDate, formatRelativeDate, shortCommit } from '../lib/format';
import { useApp } from '../state/AppContext';
import type { PackageCandidate, PermissionGrant, StoredResult } from '../types/game';

function releaseApiForCatalog(artifactUrl: string, sourceUrl: string): string {
  const match = /\/releases\/download\/([^/]+)\/game\.zip$/.exec(new URL(artifactUrl).pathname);
  const sourceParts = new URL(sourceUrl).pathname.split('/').filter(Boolean);
  if (!match || sourceParts.length < 2) throw new Error('The registry release does not contain a valid GitHub game.zip URL.');
  return `https://api.github.com/repos/${sourceParts[0]}/${sourceParts[1]}/releases/tags/${encodeURIComponent(match[1])}`;
}

export function GameDetailsPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const {
    games, results, preferences, updates, online, getGame, getInstalled, toggleFavorite, setRating,
    installCandidate, uninstall, clearGameStorage, restorePrevious, checkForUpdate, applyUpdate, notify,
  } = useApp();
  const game = getGame(id);
  const installedGame = getInstalled(id);
  const update = updates[id];
  const [tab, setTab] = useState('about');
  const [screenshot, setScreenshot] = useState(0);
  const [dialogCandidate, setDialogCandidate] = useState<PackageCandidate>();
  const [dialogMode, setDialogMode] = useState<'install' | 'update'>('install');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number>();
  const [actionError, setActionError] = useState<string>();
  const [showUninstall, setShowUninstall] = useState(false);
  const [deleteStorage, setDeleteStorage] = useState(false);
  const [deleteResults, setDeleteResults] = useState(false);
  const gameResults = useMemo(() => results.filter((result) => result.gameId === id).sort((a, b) => b.endedAt.localeCompare(a.endedAt)), [id, results]);

  if (!game) return <EmptyState title="Game not found" description="This package is not in the saved catalog or your local library."><Link to="/" className="button button-primary">Back to marketplace</Link></EmptyState>;

  const favorite = preferences.favorites.includes(game.id);
  const rating = preferences.ratings[game.id];
  const artifact = installedGame?.artifact ?? game.release?.artifact;
  const scoreDefinition = game.score;
  const similar = games.filter((item) => item.id !== game.id && item.categories.some((category) => game.categories.includes(category))).slice(0, 3);

  function personalBest(mode: string): StoredResult | undefined {
    const comparable = gameResults.filter((entry) => (entry.result.mode ?? 'standard') === mode && entry.scoreRevision === scoreDefinition?.revision && entry.result.score);
    return comparable.sort((a, b) => {
      const difference = (a.result.score?.value ?? 0) - (b.result.score?.value ?? 0);
      return scoreDefinition?.higherIsBetter ? -difference : difference;
    })[0];
  }

  async function prepareInstall() {
    if (!game?.release || game.availability === 'preview') return;
    setBusy(true);
    setActionError(undefined);
    setProgress(0);
    try {
      const onProgress = (received: number, total?: number) => setProgress(total ? received / total * 100 : undefined);
      const candidate = isLocalPackageUrl(game.release.artifact.url)
        ? await fetchSameOriginPackage(siblingReleaseUrl(game.release.artifact.url), true, onProgress)
        : await fetchCatalogPackage(game.source.url, releaseApiForCatalog(game.release.artifact.url, game.source.url), onProgress);
      setDialogMode('install');
      setDialogCandidate(candidate);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'The package could not be fetched.');
    } finally {
      setBusy(false);
      setProgress(undefined);
    }
  }

  async function confirmPermissions(grant: PermissionGrant) {
    if (!dialogCandidate) return;
    setBusy(true);
    setActionError(undefined);
    try {
      if (dialogMode === 'update') await applyUpdate(id, grant);
      else await installCandidate(dialogCandidate, grant);
      setDialogCandidate(undefined);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'The package could not be installed.');
    } finally {
      setBusy(false);
    }
  }

  async function removeInstalled() {
    await uninstall(id, deleteStorage, deleteResults);
    setShowUninstall(false);
  }

  function primaryAction() {
    if (installedGame) return <button className="button button-primary button-large" onClick={() => navigate(`/play/${encodeURIComponent(id)}`)}><Play size={19} fill="currentColor" />Play</button>;
    if (game?.availability === 'preview') return <button className="button button-primary button-large" disabled><Download size={19} />Package not published</button>;
    const local = Boolean(game?.release && isLocalPackageUrl(game.release.artifact.url));
    return <button className="button button-primary button-large" onClick={() => void prepareInstall()} disabled={busy || (!online && !local)}><Download size={19} />{online || local ? 'Install' : 'Offline'}</button>;
  }

  return <div className="details-page">
    <Link to={installedGame ? '/library' : '/'} className="back-link"><ArrowLeft size={17} />{installedGame ? 'Library' : 'Marketplace'}</Link>
    <section className="details-hero">
      <img src={game.artwork} alt="" className="details-backdrop" />
      <div className="details-hero-shade" />
      <div className="details-title"><ReviewBadge game={game} /><h1>{game.name}</h1><p>by {game.authors.map((author) => author.name).join(', ')}</p><div className="featured-tags">{game.categories.map((category) => <span key={category}>{category.replace('-', ' ')}</span>)}</div></div>
      {installedGame && <button className={`icon-button favorite-button ${favorite ? 'active' : ''}`} onClick={() => toggleFavorite(id)} aria-label={favorite ? 'Remove from favorites' : 'Add to favorites'}><Star size={22} fill={favorite ? 'currentColor' : 'none'} /></button>}
    </section>
    <div className="details-layout">
      <div className="details-main">
        <div className="details-tabs" role="tablist" aria-label="Game information">{['about', 'screenshots', 'progress', 'ratings', 'source'].map((item) => <button role="tab" aria-selected={tab === item} className={tab === item ? 'active' : ''} onClick={() => setTab(item)} key={item}>{item === 'source' ? 'Source & technical' : item[0].toUpperCase() + item.slice(1)}</button>)}</div>
        {tab === 'about' && <section className="tab-panel about-panel"><p className="eyebrow">ABOUT THIS GAME</p><h2>{game.summary}</h2><p className="long-description">{game.description}</p><div className="about-specs"><div><span>Orientation</span><strong>{game.display.orientation}</strong></div><div><span>Minimum viewport</span><strong>{game.display.minimumViewport.width} × {game.display.minimumViewport.height}</strong></div><div><span>Runtime contract</span><strong>Version {game.shell.contractVersion}</strong></div></div><div className="scoring-note"><History size={22} /><div><strong>{game.score ? game.score.label : 'Game-specific completion'}</strong><p>{game.score ? `${game.score.higherIsBetter ? 'Higher' : 'Lower'} is better${game.score.unit ? ` · measured in ${game.score.unit}` : ''} · score revision ${game.score.revision}.` : 'This game reports completion and its own statistics without a comparable primary score.'}</p><p>Each game calculates its own results. Scores are never normalized or combined across games.</p></div></div></section>}
        {tab === 'screenshots' && <section className="tab-panel">{game.screenshots.length ? <div className="screenshot-viewer"><div className="screenshot-stage"><img src={game.screenshots[screenshot]?.path} alt={game.screenshots[screenshot]?.alt} /></div><div className="screenshot-controls"><button className="icon-button" onClick={() => setScreenshot((screenshot - 1 + game.screenshots.length) % game.screenshots.length)} aria-label="Previous screenshot"><ChevronLeft /></button><span>Image {screenshot + 1} of {game.screenshots.length}</span><button className="icon-button" onClick={() => setScreenshot((screenshot + 1) % game.screenshots.length)} aria-label="Next screenshot"><ChevronRight /></button></div>{game.screenshots[screenshot]?.caption && <p className="screenshot-caption">{game.screenshots[screenshot].caption}</p>}</div> : <EmptyState title="No screenshots published" description="The package listing has not supplied screenshot metadata yet." />}</section>}
        {tab === 'progress' && <section className="tab-panel"><div className="section-heading"><div><p className="eyebrow">ON THIS DEVICE</p><h2>Your progress</h2></div>{installedGame && <button className="button button-primary" onClick={() => navigate(`/play/${encodeURIComponent(id)}`)}><Play size={16} />Play</button>}</div>{gameResults.length === 0 ? <EmptyState title="No completed attempts yet" description={installedGame ? 'Finish a round to create a local result history.' : 'Install and finish a game to create local result history.'} /> : <><div className="progress-summary"><div><span>Completed attempts</span><strong>{gameResults.length}</strong></div>{game.score && <div><span>Standard personal best</span><strong>{personalBest('standard')?.result.score?.value.toLocaleString() ?? '—'}</strong></div>}<div><span>Last played</span><strong>{formatRelativeDate(gameResults[0].endedAt)}</strong></div></div><div className="history-list">{gameResults.map((stored) => <details key={stored.recordId} className="history-entry"><summary><span>{formatDate(stored.endedAt)} · {stored.result.mode ?? 'standard'}</span><strong>{stored.result.score?.value.toLocaleString() ?? 'Completed'}</strong></summary><ResultContent result={stored.result} manifest={{ ...game, version: stored.gameVersion, score: stored.scoreRevision === game.score?.revision ? game.score : undefined }} /><small>Game {stored.gameVersion}{stored.scoreRevision ? ` · Score revision ${stored.scoreRevision}` : ''}</small></details>)}</div></>}</section>}
        {tab === 'ratings' && <section className="tab-panel"><p className="eyebrow">PRIVATE TO THIS DEVICE</p><h2>Your rating</h2>{installedGame && gameResults.length > 0 ? <><p>Would you recommend {game.name}?</p><div className="rating-actions"><button className={`rating-button ${rating?.value === 'recommended' ? 'selected' : ''}`} onClick={() => setRating(id, 'recommended')}><Heart size={21} />Recommended</button><button className={`rating-button negative ${rating?.value === 'not-recommended' ? 'selected' : ''}`} onClick={() => setRating(id, 'not-recommended')}><HeartOff size={21} />Not recommended</button></div>{rating && <div className="rating-status">Saved as {rating.value === 'recommended' ? 'Recommended' : 'Not recommended'} for version {rating.gameVersion}. <button onClick={() => setRating(id)}>Remove rating</button></div>}<p className="muted">Only you can see this. It never affects scores, marketplace order, or featuring.</p></> : <EmptyState title="No rating yet" description="Install the game and complete one attempt before leaving a private recommendation." />}<div className="marketplace-review"><ShieldCheck size={23} /><div><strong>{installedGame?.installation.reviewed || game.availability === 'available' ? 'Marketplace reviewed release' : installedGame ? 'Direct install' : 'Preview listing'}</strong><p>{installedGame?.installation.reviewed || game.availability === 'available' ? 'This version has a marketplace registry record.' : 'This package has not been endorsed by marketplace maintainers.'}</p></div></div></section>}
        {tab === 'source' && <section className="tab-panel"><p className="eyebrow">OPEN BY DEFAULT</p><h2>Source and technical details</h2><a className="source-link" href={game.source.url} target="_blank" rel="noreferrer"><Code2 size={22} /><span><strong>{game.source.url.replace('https://github.com/', '')}</strong><small>Public source repository</small></span><ExternalLink size={17} /></a><dl className="technical-list"><div><dt>License</dt><dd>{game.license}</dd></div><div><dt>Package ID</dt><dd><code>{game.id}</code><button className="icon-button" onClick={() => { void navigator.clipboard.writeText(game.id); notify('Package ID copied.'); }} aria-label="Copy package ID"><Copy size={15} /></button></dd></div><div><dt>Version</dt><dd>{installedGame?.manifest.version ?? game.version}</dd></div><div><dt>Source commit</dt><dd><code>{shortCommit(game.source.revision)}</code></dd></div><div><dt>Supported shells</dt><dd><code>{game.shell.supportedVersions}</code></dd></div><div><dt>Entry point</dt><dd><code>{game.entry.path}</code></dd></div>{artifact && <><div><dt>Archive size</dt><dd>{formatBytes(artifact.sizeBytes)}</dd></div><div><dt>Archive integrity</dt><dd><code>{artifact.integrity}</code></dd></div></>}</dl></section>}
      </div>
      <aside className="install-panel">
        {primaryAction()}
        {installedGame && <div className="installed-version"><Check size={15} />Installed v{installedGame.manifest.version}</div>}
        {!installedGame && game.availability === 'preview' && <p className="preview-explanation">This is a catalog preview for planning. The external package will be added in step 4.</p>}
        {busy && <ProgressBar value={progress} label="Fetching and verifying package" />}
        {actionError && <ErrorNotice title="Package action failed">{actionError}</ErrorNotice>}
        {installedGame && <div className="update-box"><div><strong>Updates</strong><span>{update?.status === 'checking' ? 'Checking…' : update?.status === 'up-to-date' ? 'Up to date' : update?.status === 'pending-permission' ? 'Permission approval needed' : update?.status === 'available' ? `Version ${update.candidate?.manifest.version} available` : update?.status === 'waiting' ? 'Ready after this game closes' : update?.status === 'failed' ? 'Update check failed' : update?.status === 'incompatible' ? 'Latest release incompatible' : 'Check GitHub for a new release'}</span></div>{update?.candidate && ['available', 'pending-permission'].includes(update.status) ? <button className="button button-secondary" onClick={() => { if (update.status === 'pending-permission') { setDialogMode('update'); setDialogCandidate(update.candidate); } else void applyUpdate(id); }}>{update.status === 'pending-permission' ? 'Review update' : 'Update now'}</button> : <button className="button button-quiet" onClick={() => void checkForUpdate(id)} disabled={update?.status === 'checking' || !online}><RefreshCw size={15} />Check now</button>}{update?.message && <small>{update.message}</small>}</div>}
        <div className="install-metadata"><div><span>Version</span><strong>{installedGame?.manifest.version ?? game.version}</strong></div><div><span>Download</span><strong>{artifact ? formatBytes(artifact.sizeBytes) : 'Not published'}</strong></div><div><span>Updated</span><strong>{formatDate(game.updatedAt)}</strong></div></div>
        <h3>Permissions</h3><PermissionList manifest={installedGame?.manifest ?? game} granted={installedGame?.granted} />
        <div className="review-source"><ShieldCheck size={17} /><span>{installedGame?.installation.reviewed ? 'Marketplace reviewed' : installedGame ? 'Unreviewed direct install' : game.availability === 'available' ? 'Marketplace listing' : 'Preview only'}</span></div>
        {installedGame && <div className="management-actions"><h3>Manage</h3>{installedGame.previous && <button onClick={() => void restorePrevious(id)}><RotateCcw size={16} />Restore previous version</button>}<button onClick={() => { if (window.confirm(`Clear all game-owned storage for ${game.name}? Result history will be kept.`)) void clearGameStorage(id); }}><Trash2 size={16} />Clear saved game data</button><button className="danger-text" onClick={() => setShowUninstall(true)}><Trash2 size={16} />Uninstall game</button></div>}
      </aside>
    </div>
    {similar.length > 0 && <section className="similar-section"><div className="section-heading"><h2>Similar games</h2></div><div className="similar-links">{similar.map((item) => <Link key={item.id} to={`/game/${encodeURIComponent(item.id)}`}><img src={item.artwork} alt="" /><span><strong>{item.name}</strong><small>{item.summary}</small></span></Link>)}</div></section>}
    {dialogCandidate && <PermissionDialog manifest={dialogCandidate.manifest} title={dialogMode === 'update' ? `Review update to ${dialogCandidate.manifest.version}` : `Install ${dialogCandidate.manifest.name}?`} confirmLabel={dialogMode === 'update' ? 'Approve and update' : 'Install game'} initial={dialogMode === 'update' ? installedGame?.granted : undefined} onConfirm={(grant) => void confirmPermissions(grant)} onClose={() => setDialogCandidate(undefined)} />}
    {showUninstall && <Dialog title={`Uninstall ${game.name}?`} onClose={() => setShowUninstall(false)}><p>The downloaded package will be removed. Choose what happens to its local data.</p><label className="check-row"><input type="checkbox" checked={deleteStorage} onChange={(event) => setDeleteStorage(event.target.checked)} />Delete isolated game storage</label><label className="check-row"><input type="checkbox" checked={deleteResults} onChange={(event) => setDeleteResults(event.target.checked)} />Delete result history and personal bests</label><div className="dialog-actions"><button className="button button-secondary" onClick={() => setShowUninstall(false)}>Cancel</button><button className="button button-danger" onClick={() => void removeInstalled()}>Uninstall</button></div></Dialog>}
  </div>;
}
