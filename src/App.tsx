import { Link, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/AppLayout';
import { EmptyState, ErrorNotice, Spinner } from './components/Ui';
import { FetcherPage } from './pages/FetcherPage';
import { GameDetailsPage } from './pages/GameDetailsPage';
import { GamePlayerPage } from './pages/GamePlayerPage';
import { LibraryPage } from './pages/LibraryPage';
import { CategoryPage, MarketplacePage, SearchPage } from './pages/MarketplacePage';
import { AppProvider, useApp } from './state/AppContext';

function AppRoutes() {
  const { loading, loadError } = useApp();
  if (loading) return <Spinner label="Opening the marketplace…" />;
  if (loadError) {
    return <EmptyState title="The app could not load" description="Catalog or local data failed to open. Reload after checking this device's storage and connection.">
      <ErrorNotice title="Load failed">{loadError}</ErrorNotice>
      <button className="button button-primary" onClick={() => window.location.reload()}>Reload</button>
    </EmptyState>;
  }
  return <Routes>
    <Route element={<AppLayout />}>
      <Route index element={<MarketplacePage />} />
      <Route path="search" element={<SearchPage />} />
      <Route path="category/:categoryId" element={<CategoryPage />} />
      <Route path="library" element={<LibraryPage />} />
      <Route path="game/:id" element={<GameDetailsPage />} />
      <Route path="fetch" element={<FetcherPage />} />
      <Route path="*" element={<EmptyState title="Page not found" description="Return to the marketplace or open your installed library."><Link to="/" className="button button-primary">Back to marketplace</Link></EmptyState>} />
    </Route>
    <Route path="play/:id" element={<GamePlayerPage />} />
  </Routes>;
}

export default function App() {
  return <AppProvider><AppRoutes /></AppProvider>;
}
