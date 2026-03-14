import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { initErrorMonitor } from "./lib/errorMonitor";

// Initialize error monitoring for admin alerts
initErrorMonitor();

createRoot(document.getElementById("root")!).render(<App />);
