import { Check, ChevronRight, Clock3, Download, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useApp } from '../state/AppContext';
import type { CatalogGame } from '../types/game';
import { formatRelativeDate } from '../lib/format';

export function GameArt({ game, className = '' }: { game: CatalogGame; className?: string }) {
  return <img className={`game-art ${className}`} src={game.artwork} alt="" loading="lazy" />;
}

export function ReviewBadge({ game }: { game: CatalogGame }) {
  const { getInstalled } = useApp();
  const installed = getInstalled(game.id);
  const reviewed = installed ? installed.installation.reviewed : game.availability === 'available';
  return <span className={`badge ${reviewed ? 'badge-success' : 'badge-muted'}`}>{reviewed ? <Check size={13} /> : null}{reviewed ? 'Reviewed' : game.availability === 'preview' ? 'Preview listing' : 'Direct install'}</span>;
}

export function GameCard({ game, compact = false }: { game: CatalogGame; compact?: boolean }) {
  const { getInstalled, preferences, updates } = useApp();
  const installed = getInstalled(game.id);
  const update = updates[game.id];
  const favorite = preferences.favorites.includes(game.id);
  return (
    <Link to={`/game/${encodeURIComponent(game.id)}`} className={`game-card ${compact ? 'game-card-compact' : ''}`}>
      <div className="card-art-wrap">
        <GameArt game={game} />
        {favorite && <span className="favorite-marker" title="Favorite"><Star size={15} fill="currentColor" /></span>}
      </div>
      <div className="card-body">
        <div className="card-title-row"><h3>{game.name}</h3><ChevronRight size={18} /></div>
        <p className="maker">{game.authors.map((author) => author.name).join(', ')}</p>
        {!compact && <p className="card-summary">{game.summary}</p>}
        <div className="card-categories">{game.categories.slice(0, 2).map((category) => <span key={category}>{category.replace('-', ' ')}</span>)}</div>
        <div className="card-footer">
          <ReviewBadge game={game} />
          <span className={`install-state ${update?.candidate && update.candidate.manifest.version !== installed?.manifest.version ? 'has-update' : ''}`}>
            {installed ? <><Check size={14} />{update?.status === 'pending-permission' ? 'Review update' : 'Installed'}</> : game.availability === 'preview' ? <><Clock3 size={14} />Coming later</> : <><Download size={14} />Available</>}
          </span>
        </div>
      </div>
    </Link>
  );
}

export function GameRow({ game }: { game: CatalogGame }) {
  const { preferences } = useApp();
  const lastPlayed = preferences.lastPlayed[game.id];
  return (
    <Link to={`/game/${encodeURIComponent(game.id)}`} className="game-row">
      <GameArt game={game} />
      <div><h3>{game.name}</h3><p>{lastPlayed ? `Last played ${formatRelativeDate(lastPlayed)}` : game.summary}</p></div>
      <ChevronRight size={20} />
    </Link>
  );
}
