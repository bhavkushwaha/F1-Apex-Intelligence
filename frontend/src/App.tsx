import { Suspense, lazy } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { NavBar } from "./components/NavBar";
import { CircuitLoader } from "./components/CircuitLoader";
import { Footer } from "./components/Footer";

const HomePage = lazy(() => import("./pages/HomePage"));
const DriverAnalyticsPage = lazy(() => import("./pages/DriverAnalyticsPage"));
const RaceExplorerPage = lazy(() => import("./pages/RaceExplorerPage"));
const HistoryPage = lazy(() => import("./pages/HistoryPage"));
const TelemetryPage = lazy(() => import("./pages/TelemetryPage"));

function App() {
  return (
    <div className="min-h-screen bg-grid bg-[size:42px_42px]">
      <NavBar />
      <Suspense fallback={<CircuitLoader label="Completing the archive circuit and loading race data." />}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/drivers" element={<DriverAnalyticsPage />} />
          <Route path="/races" element={<RaceExplorerPage />} />
          <Route path="/race/:meetingId" element={<RaceExplorerPage />} />
          <Route path="/session/:sessionId" element={<RaceExplorerPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/telemetry" element={<TelemetryPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      <Footer />
    </div>
  );
}

export default App;
