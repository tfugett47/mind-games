import { BookOpen, Download, Library, Moon, Search, Store, Sun, Wrench } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useApp } from '../state/AppContext';

export function AppLayout() {
  const { online, preferences, updatePreferences, toast } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [query, setQuery] = useState(() => new URLSearchParams(location.search).get('q') ?? '');

  function search(event: FormEvent) {
    event.preventDefault();
    const value = query.trim();
    navigate(value ? `/search?q=${encodeURIComponent(value)}` : '/search');
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <Link to="/" className="brand" aria-label="Brain Commons marketplace">
          <span className="brand-mark"><BookOpen size={23} /></span>
          <span>Brain <strong>Commons</strong></span>
        </Link>
        <nav className="desktop-nav" aria-label="Primary navigation">
          <NavLink to="/" end>Marketplace</NavLink>
          <NavLink to="/library">Library</NavLink>
        </nav>
        <form className="top-search" onSubmit={search} role="search">
          <Search size={17} aria-hidden="true" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search games and makers" aria-label="Search games and makers" />
        </form>
        <Link className="tools-link" to="/fetch"><Wrench size={17} /><span>Fetch from GitHub</span></Link>
        <button
          className="icon-button theme-toggle"
          onClick={() => updatePreferences({ theme: preferences.theme === 'dark' ? 'light' : 'dark' })}
          aria-label={`Use ${preferences.theme === 'dark' ? 'light' : 'dark'} theme`}
          title={`Use ${preferences.theme === 'dark' ? 'light' : 'dark'} theme`}
        >
          {preferences.theme === 'dark' ? <Sun size={19} /> : <Moon size={19} />}
        </button>
      </header>
      {!online && <div className="offline-banner" role="status">You’re offline. Installed games and saved catalog data remain available.</div>}
      <main className="page-container"><Outlet /></main>
      <nav className="bottom-nav" aria-label="Mobile navigation">
        <NavLink to="/" end><Store size={20} /><span>Marketplace</span></NavLink>
        <NavLink to="/library"><Library size={20} /><span>Library</span></NavLink>
        <NavLink to="/fetch"><Download size={20} /><span>Fetch</span></NavLink>
      </nav>
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
