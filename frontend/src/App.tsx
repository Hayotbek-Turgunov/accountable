import { Route, Routes } from "react-router-dom";
import { Rail } from "./components/Rail";
import { TopBar } from "./components/TopBar";
import Contacts from "./pages/Contacts";
import ContactPage from "./pages/ContactPage";
import Dashboard from "./pages/Dashboard";
import Deals from "./pages/Deals";
import DealPage from "./pages/DealPage";
import NotFound from "./pages/NotFound";
import OrganizationPage from "./pages/OrganizationPage";
import Organizations from "./pages/Organizations";
import Pipeline from "./pages/Pipeline";

export default function App() {
  return (
    <div className="app">
      <Rail />
      <main className="main">
        <TopBar />
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/organizations" element={<Organizations />} />
          <Route path="/organizations/:id" element={<OrganizationPage />} />
          <Route path="/contacts" element={<Contacts />} />
          <Route path="/contacts/:id" element={<ContactPage />} />
          <Route path="/deals" element={<Deals />} />
          <Route path="/deals/:id" element={<DealPage />} />
          <Route path="/pipeline" element={<Pipeline />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </div>
  );
}
