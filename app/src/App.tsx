import { useEffect } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import Landing from "./pages/Landing";
import Dashboard from "./pages/Dashboard";
import CreateInvoice from "./pages/CreateInvoice";
import InvoicePage from "./pages/InvoicePage";
import NotFound from "./pages/NotFound";
import AppShell from "./components/AppShell";

export default function App() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route element={<AppShell />}>
        <Route path="/app" element={<Dashboard />} />
        <Route path="/app/new" element={<CreateInvoice />} />
        <Route path="/i/:id" element={<InvoicePage />} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
