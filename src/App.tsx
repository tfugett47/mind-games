import { Link, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/AppLayout';
import { EmptyState } from './components/Ui';
import { FetcherPage } from './pages/FetcherPage';
import { GameDetailsPage } from './pages/GameDetailsPage';
import { GamePlayerPage } from './pages/GamePlayerPage';
import { LibraryPage } from './pages/LibraryPage';
import { CategoryPage, MarketplacePage, SearchPage } from './pages/MarketplacePage';
import { AppProvider } from './state/AppContext';

export default function App() {
  return <AppProvider><Routes>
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
  </Routes></AppProvider>;
}
