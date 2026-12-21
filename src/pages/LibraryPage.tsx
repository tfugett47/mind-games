import { Check, Download, Library as LibraryIcon, RefreshCw, Search, Star, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { GameCard, GameRow } from '../components/GameCard';
import { EmptyState, PageHeading } from '../components/Ui';
import { useApp } from '../state/AppContext';
import { formatBytes } from '../lib/format';

export function LibraryPage() {
  const { games, installed, preferences, updates, updatePreferences, checkForUpdate } = useApp();
  const [params, setParams] = useSearchParams();
  const view = params.get('view') ?? 'all';
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('recent');
  const installedGames = games.filter((game) => installed.some((item) => item.manifest.id === game.id));
  const filtered = useMemo(() => installedGames.filter((game) => `${game.name} ${game.authors.map((author) => author.name).join(' ')}`.toLowerCase().includes(query.toLowerCase())).sort((a, b) => {
    if (sort === 'name') return a.name.localeCompare(b.name);
    if (sort === 'favorites') return Number(preferences.favorites.includes(b.id)) - Number(preferences.favorites.includes(a.id)) || a.name.localeCompare(b.name);
    return (preferences.lastPlayed[b.id] ?? '').localeCompare(preferences.lastPlayed[a.id] ?? '') || a.name.localeCompare(b.name);
  }), [installedGames, preferences.favorites, preferences.lastPlayed, query, sort]);
  const recent = [...installedGames].sort((a, b) => (preferences.lastPlayed[b.id] ?? '').localeCompare(preferences.lastPlayed[a.id] ?? '')).filter((game) => preferences.lastPlayed[game.id]).slice(0, 5);
  const favorites = installedGames.filter((game) => preferences.favorites.includes(game.id));
  const updateGames = installedGames.filter((game) => updates[game.id] && !['idle', 'up-to-date'].includes(updates[game.id].status));

  return <div className="library-page">
    <PageHeading eyebrow="YOUR OFFLINE COLLECTION" title="Library" description={`${installed.length} installed ${installed.length === 1 ? 'game' : 'games'} · Progress stays on this device.`} actions={<button className="button button-secondary" onClick={() => installed.forEach((game) => void checkForUpdate(game.manifest.id))} disabled={!installed.length}><RefreshCw size={17} />Check updates</button>} />
    <div className="library-tabs" role="tablist"><button role="tab" aria-selected={view === 'all'} className={view === 'all' ? 'active' : ''} onClick={() => setParams({})}>Installed games</button><button role="tab" aria-selected={view === 'updates'} className={view === 'updates' ? 'active' : ''} onClick={() => setParams({ view: 'updates' })}>Updates {updateGames.length > 0 && <span>{updateGames.length}</span>}</button></div>
    {view === 'updates' ? <section className="updates-panel">
      <div className="settings-row"><div><strong>Automatic background updates</strong><p>Verified updates activate between sessions. Permission changes always require approval.</p></div><button className={`toggle ${preferences.autoUpdates ? 'on' : ''}`} role="switch" aria-checked={preferences.autoUpdates} onClick={() => updatePreferences({ autoUpdates: !preferences.autoUpdates })} aria-label="Automatic background updates"><span /></button></div>
      {updateGames.length === 0 ? <EmptyState title="No pending updates" description="Check for updates to compare your installed packages with their GitHub release sources."><button className="button button-secondary" onClick={() => installed.forEach((game) => void checkForUpdate(game.manifest.id))} disabled={!installed.length}>Check all games</button></EmptyState> : <div className="update-list">{updateGames.map((game) => { const update = updates[game.id]; return <div className="update-row" key={game.id}><img src={game.artwork} alt="" /><div><Link to={`/game/${encodeURIComponent(game.id)}`}><strong>{game.name}</strong></Link><p>{update.candidate ? `${installed.find((item) => item.manifest.id === game.id)?.manifest.version} → ${update.candidate.manifest.version}` : update.status}</p>{update.message && <small>{update.message}</small>}</div><Link className="button button-secondary" to={`/game/${encodeURIComponent(game.id)}`}>{update.status === 'pending-permission' ? 'Review' : 'View update'}</Link></div>; })}</div>}
    </section> : <>
      {installed.length === 0 ? <EmptyState title="Build your offline library" description="Marketplace games are downloaded separately. Install one here, or fetch any compatible public GitHub release."><Link to="/" className="button button-primary">Browse marketplace</Link><Link to="/fetch" className="button button-secondary"><Download size={17} />Fetch from GitHub</Link></EmptyState> : <>
        <div className="library-controls"><label className="library-search"><Search size={18} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search installed games" aria-label="Search installed games" /></label><select value={sort} onChange={(event) => setSort(event.target.value)} aria-label="Sort installed games"><option value="recent">Recently played</option><option value="name">Name A–Z</option><option value="favorites">Favorites first</option></select></div>
        {recent.length > 0 && !query && <section className="library-section"><div className="section-heading"><h2>Recently played</h2></div><div className="recent-list">{recent.map((game) => <GameRow game={game} key={game.id} />)}</div></section>}
        {favorites.length > 0 && !query && <section className="library-section"><div className="section-heading"><h2><Star size={21} />Favorites</h2></div><div className="game-grid">{favorites.map((game) => <GameCard game={game} compact key={game.id} />)}</div></section>}
        <section className="library-section"><div className="section-heading"><h2><LibraryIcon size={22} />All installed games</h2><span>{filtered.length} shown</span></div>{filtered.length ? <div className="game-grid">{filtered.map((game) => <GameCard game={game} key={game.id} />)}</div> : <EmptyState title="No installed games match" description="Try a different name or maker." />}</section>
      </>}
    </>}
    <section className="local-data-note"><Trash2 size={18} /><div><strong>Local by design</strong><p>Packages, game storage, ratings, and result history live in this browser. Clearing site data removes them.</p></div><span>{formatBytes(installed.reduce((total, game) => total + game.artifact.sizeBytes, 0))} downloaded</span></section>
    {installed.length > 0 && !updateGames.length && <div className="up-to-date-note"><Check size={16} />Updates appear here after a manual or background check.</div>}
  </div>;
}
