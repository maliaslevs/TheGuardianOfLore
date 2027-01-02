import LoadingTale from '@/components/LoadingTale';
import '@/lib/motion';
import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { NavHistoryTracker } from '@/lib/navHistory';
import DialogHost from '@/components/DialogHost';
import UniverseHome from '@/pages/UniverseHome';
import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import ScrollToTop from './components/ScrollToTop';
import OtherWindows from '@/components/OtherWindows';
import GlobalIconTooltip from '@/components/GlobalIconTooltip';
import { ThemeProvider } from '@/lib/ThemeContext';
import Home from './pages/Home';
import MultiversalLibrary from './pages/MultiversalLibrary';
import UniverseLibrary from './pages/UniverseLibrary';
import SeriesPage from './pages/SeriesPage';
import MultiverseTree from './pages/MultiverseTree';
import TimeAcross from './pages/TimeAcross';
import BackupPage from './pages/BackupPage';
import UniverseView from './pages/UniverseView';
import WorldHub from './pages/WorldHub';
import PlanRoomPage from './pages/PlanRoomPage';
import MapStudio from './pages/MapStudio';
import WorldBoards from './pages/WorldBoards';
import WorldDocuments from '@/pages/WorldDocuments';
import DocumentViewer from '@/pages/DocumentViewer';
import LoreLibrary from './pages/LoreLibrary';
import LoreEntryDetail from './pages/LoreEntryDetail';
import TimelinePage from './pages/TimelinePage';
import Settings from './pages/Settings';
import TaxonomyPage from './pages/TaxonomyPage';
import WorldSettings from './pages/WorldSettings';
import WorldTimeline from './pages/WorldTimeline';
import EconomicBank from './pages/EconomicBank';
import PlanetaryRegistry from './pages/PlanetaryRegistry';
import LanguageDetail from './pages/LanguageDetail';
import ResourceDetail from './pages/ResourceDetail';
import AboutPage from './pages/AboutPage';
import TutorialGuide from '@/components/TutorialGuide';
import { SaveCorner } from '@/components/SaveButton';
import LibrarianNews from '@/components/ai/LibrarianNews';
import { inComputer } from '@/lib/room/computer';
// Add page imports here

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, navigateToLogin } = useAuth();

  // Show loading spinner while checking app public settings or auth
  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center">
        <LoadingTale />
      </div>
    );
  }

  // Handle authentication errors
  if (authError) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    } else if (authError.type === 'auth_required') {
      // Redirect to login automatically
      navigateToLogin();
      return null;
    }
  }

  // Render the main app
  return (
    <OtherWindows>{(fresh) => <Routes key={fresh}>
      <Route path="/" element={<Home />} />
      <Route path="/multiversal" element={<MultiversalLibrary />} />
      <Route path="/multiverse" element={<MultiverseTree />} />
      <Route path="/multiverse/time" element={<TimeAcross />} />
      <Route path="/backup" element={<BackupPage />} />
      <Route path="/about" element={<AboutPage />} />
      <Route path="/universe/:id" element={<UniverseView />} />
      <Route path="/universe/:id/home" element={<UniverseHome />} />
      <Route path="/universe/:id/library" element={<UniverseLibrary />} />
      <Route path="/universe/:id/series" element={<SeriesPage />} />
      <Route path="/universe/:id/timeline" element={<TimelinePage />} />
      <Route path="/universe/:id/settings" element={<Settings />} />
      <Route path="/universe/:id/registry" element={<PlanetaryRegistry />} />
      <Route path="/universe/:id/taxonomy" element={<TaxonomyPage />} />
      <Route path="/world/:id" element={<WorldHub />} />
      <Route path="/world/:id/map" element={<MapStudio />} />
      <Route path="/world/:id/room/:mapId" element={<PlanRoomPage />} />
      <Route path="/world/:id/lore" element={<LoreLibrary />} />
      <Route path="/world/:id/lore/:entryId" element={<LoreEntryDetail />} />
      <Route path="/world/:id/boards" element={<WorldBoards />} />
      <Route path="/world/:id/boards/:boardId" element={<WorldBoards />} />
      <Route path="/world/:id/documents" element={<WorldDocuments />} />
      <Route path="/world/:id/documents/:docId" element={<DocumentViewer />} />
      <Route path="/world/:id/timeline" element={<WorldTimeline />} />
      <Route path="/world/:id/taxonomy" element={<TaxonomyPage />} />
      <Route path="/world/:id/economy" element={<EconomicBank />} />
      <Route path="/world/:id/resource/:goodId" element={<ResourceDetail />} />
      <Route path="/world/:id/settings" element={<WorldSettings />} />
      <Route path="/world/:id/settings/:section" element={<WorldSettings />} />
      <Route path="/language/:id" element={<LanguageDetail />} />
      <Route path="/off" element={null} />{/* a room's computer, between pages */}
      <Route path="*" element={<PageNotFound />} />
    </Routes>}</OtherWindows>
  );
};


function App() {

  return (
    <AuthProvider>
      <ThemeProvider>
        <QueryClientProvider client={queryClientInstance}>
          <Router>
            <ScrollToTop />
            <NavHistoryTracker />
            <GlobalIconTooltip />
            <AuthenticatedApp />
            <SaveCorner />
            <LibrarianNews />
            {!inComputer && <TutorialGuide />}
          </Router>
          <Toaster />
          <DialogHost />
        </QueryClientProvider>
      </ThemeProvider>
    </AuthProvider>
  )
}

export default App