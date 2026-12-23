import { ArrowRight, Download, Gamepad2, Search, ShieldCheck } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { GameArt, GameCard } from '../components/GameCard';
import { EmptyState, PageHeading } from '../components/Ui';
import { useApp } from '../state/AppContext';
import { CATEGORY_DEFINITIONS } from '../types/game';
import { formatBytes, formatDate } from '../lib/format';

export function MarketplacePage() {
  const { catalog, online } = useApp();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const featured = catalog.find((game) => game.featured) ?? catalog[0];
  const updated = useMemo(() => [...catalog].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 4), [catalog]);

  function search(event: FormEvent) {
    event.preventDefault();
    if (query.trim()) navigate(`/search?q=${encodeURIComponent(query.trim())}`);
  }

  return (
    <div className="marketplace-page">
      <PageHeading eyebrow="OPEN-SOURCE GAMES" title="Find your next favorite challenge" description="Discover independent games, inspect their source, and install only what you want to play." />
      <form className="mobile-search" onSubmit={search} role="search"><Search size={19} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search games and makers" aria-label="Search the marketplace" /></form>
      {featured && <section className="featured-game" aria-labelledby="featured-title">
        <GameArt game={featured} className="featured-art" />
        <div className="featured-shade" />
        <div className="featured-content">
          <div className="featured-label"><ShieldCheck size={16} />{featured.availability === 'available' ? 'FEATURED GAME' : 'FEATURED PREVIEW'}</div>
          <h2 id="featured-title">{featured.name}</h2>
          <p>{featured.summary}</p>
          <div className="featured-tags">{featured.categories.map((category) => <span key={category}>{category}</span>)}</div>
          <div className="featured-actions"><Link className="button button-primary" to={`/game/${encodeURIComponent(featured.id)}`}>View game <ArrowRight size={18} /></Link>{featured.availability === 'available' ? <Link className="button button-secondary" to={`/game/${encodeURIComponent(featured.id)}`}>Install</Link> : <button className="button button-secondary" disabled title="The external game package has not been published yet">Package coming later</button>}</div>
          <span className="featured-meta">Version {featured.version} · {featured.permissions?.network ? 'Network requested' : 'No network requested'}</span>
        </div>
      </section>}
      <section className="catalog-section"><div className="section-heading"><div><p className="eyebrow">EXPLORE BY SKILL</p><h2>Browse categories</h2></div></div><div className="category-grid">{CATEGORY_DEFINITIONS.map((category, index) => <Link to={`/category/${category.id}`} className="category-card" key={category.id}><span className={`category-symbol category-symbol-${index + 1}`}><Gamepad2 size={21} /></span><div><strong>{category.name}</strong><span>{catalog.filter((game) => game.categories.includes(category.id)).length} {catalog.filter((game) => game.categories.includes(category.id)).length === 1 ? 'game' : 'games'}</span></div><ArrowRight size={17} /></Link>)}</div></section>
      <section className="catalog-section"><div className="section-heading"><div><p className="eyebrow">FRESH FROM THE REGISTRY</p><h2>New and updated</h2></div><Link to="/search">View all <ArrowRight size={16} /></Link></div><div className="game-grid">{updated.map((game) => <GameCard game={game} key={game.id} />)}</div></section>
      <section className="open-source-callout"><div><p className="eyebrow">BUILT IN THE OPEN</p><h2>Your game belongs here, too.</h2><p>Fetch a public GitHub release, test it in the real sandbox, and install it without waiting for a marketplace listing.</p></div><Link to="/fetch" className="button button-secondary"><Download size={18} />Fetch from GitHub</Link></section>
      {!online && <p className="catalog-footnote">Catalog shown from local cache. Last registry update: {catalog[0] ? formatDate(catalog[0].updatedAt) : 'unknown'}.</p>}
    </div>
  );
}

export function SearchPage() {
  const { games, addRecentSearch, preferences } = useApp();
  const [params, setParams] = useSearchParams();
  const [input, setInput] = useState(params.get('q') ?? '');
  const query = params.get('q') ?? '';
  const category = params.get('category') ?? '';
  const installedOnly = params.get('installed') === 'true';
  const { getInstalled } = useApp();
  const filtered = games.filter((game) => {
    const haystack = `${game.name} ${game.summary} ${game.id} ${game.authors.map((author) => author.name).join(' ')} ${game.categories.join(' ')}`.toLowerCase();
    return (!query || haystack.includes(query.toLowerCase())) && (!category || game.categories.includes(category as never)) && (!installedOnly || getInstalled(game.id));
  }).sort((a, b) => a.name.localeCompare(b.name));

  function submit(event: FormEvent) {
    event.preventDefault();
    const next = new URLSearchParams(params);
    if (input.trim()) next.set('q', input.trim()); else next.delete('q');
    setParams(next);
    addRecentSearch(input);
  }

  return <div><PageHeading eyebrow="MARKETPLACE CATALOG" title={query ? `Results for “${query}”` : 'Browse all games'} description={`${filtered.length} ${filtered.length === 1 ? 'game' : 'games'} found. Preview listings are clearly marked.`} />
    <form className="catalog-search" onSubmit={submit}><Search size={20} /><input value={input} onChange={(event) => setInput(event.target.value)} placeholder="Name, maker, package ID, or category" aria-label="Search catalog" /><button className="button button-primary">Search</button></form>
    <div className="filter-row"><select value={category} onChange={(event) => { const next = new URLSearchParams(params); if (event.target.value) next.set('category', event.target.value); else next.delete('category'); setParams(next); }} aria-label="Filter by category"><option value="">All categories</option>{CATEGORY_DEFINITIONS.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select><label className="check-filter"><input type="checkbox" checked={installedOnly} onChange={(event) => { const next = new URLSearchParams(params); if (event.target.checked) next.set('installed', 'true'); else next.delete('installed'); setParams(next); }} />Installed only</label></div>
    {!query && preferences.recentSearches.length > 0 && <div className="recent-searches"><span>Recent searches</span>{preferences.recentSearches.map((item) => <button key={item} onClick={() => { setInput(item); setParams({ q: item }); }}>{item}</button>)}</div>}
    {filtered.length ? <div className="game-grid">{filtered.map((game) => <GameCard game={game} key={game.id} />)}</div> : <EmptyState title="No games found" description="Try removing a filter, or fetch an unlisted package directly from GitHub."><Link to="/fetch" className="button button-secondary">Open GitHub fetcher</Link></EmptyState>}
  </div>;
}

export function CategoryPage() {
  const { categoryId } = useParams();
  const category = CATEGORY_DEFINITIONS.find((item) => item.id === categoryId);
  const { games } = useApp();
  if (!category) return <EmptyState title="Unknown category" description="Choose a category from the marketplace."><Link className="button button-primary" to="/">Back to marketplace</Link></EmptyState>;
  const filtered = games.filter((game) => game.categories.includes(category.id));
  return <div><Link to="/" className="back-link">Marketplace</Link><PageHeading eyebrow="CATEGORY" title={category.name} description={category.description} /><div className="game-grid">{filtered.map((game) => <GameCard game={game} key={game.id} />)}</div>{filtered.length === 0 && <EmptyState title="No games here yet" description="This category is ready for community submissions."><Link to="/fetch" className="button button-primary">Fetch a game</Link></EmptyState>}</div>;
}

export function CatalogSize({ bytes }: { bytes?: number }) {
  return <>{bytes === undefined ? 'Package size unavailable' : formatBytes(bytes)}</>;
}
