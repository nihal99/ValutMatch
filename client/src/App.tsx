import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";
import { LocationProvider } from "./context/LocationContext";
import { Navbar } from "./components/Navbar";
import { AuthModal } from "./components/AuthModal";
import { LandingPage } from "./pages/LandingPage";
import { ReportFoundPage } from "./pages/ReportFoundPage";
import { ReportLostPage } from "./pages/ReportLostPage";
import { VaultFeedPage } from "./pages/VaultFeedPage";
import { CampusMapPage } from "./pages/CampusMapPage";
import { RecoveryHubPage } from "./pages/RecoveryHubPage";
import { AdminDeskPage } from "./pages/AdminDeskPage";

export function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <LocationProvider>
            <div className="min-h-screen flex flex-col">
            <Navbar />
            <main className="flex-1">
              <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route path="/vault" element={<VaultFeedPage />} />
                <Route path="/report-found" element={<ReportFoundPage />} />
                <Route path="/report-lost" element={<ReportLostPage />} />
                <Route path="/map" element={<CampusMapPage />} />
                <Route path="/recovery" element={<RecoveryHubPage />} />
                <Route path="/admin" element={<AdminDeskPage />} />
              </Routes>
            </main>
            <footer className="border-t border-white/10 py-6 text-center text-xs text-slate-500">
              VaultMatch AI • Privacy-First Blind-Match &amp; Multi-Agent Gatekeeper
            </footer>
            <AuthModal />
          </div>
          </LocationProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

export default App;
