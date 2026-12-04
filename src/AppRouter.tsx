import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { ScrollToTop } from "./components/ScrollToTop";

import Index from "./pages/Index";
import LandingPage from "./pages/LandingPage";
import NeedPage from "./pages/NeedPage";
import OfferPage from "./pages/OfferPage";
import SettingsPage from "./pages/SettingsPage";
import VerifyPage from "./pages/VerifyPage";
import TrustPage from "./pages/TrustPage";
import MessagesPage from "./pages/MessagesPage";
import BrainPage from "./pages/BrainPage";
import ImpactPage from "./pages/ImpactPage";
import { NIP19Page } from "./pages/NIP19Page";
import NotFound from "./pages/NotFound";

export function AppRouter() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/browse" element={<Index />} />
        <Route path="/need" element={<NeedPage />} />
        <Route path="/offer" element={<OfferPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/verify" element={<VerifyPage />} />
        <Route path="/trust" element={<TrustPage />} />
        <Route path="/messages" element={<MessagesPage />} />
        <Route path="/assistant" element={<BrainPage />} />
        <Route path="/impact" element={<ImpactPage />} />
        <Route path="/brain" element={<Navigate to="/assistant" replace />} />
        {/* NIP-19 route for npub1, note1, naddr1, nevent1, nprofile1 */}
        <Route path="/:nip19" element={<NIP19Page />} />
        {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  );
}
export default AppRouter;