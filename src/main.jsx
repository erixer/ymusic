import React from "react";
import ReactDOM from "react-dom/client";
import App from "./app/App.jsx";
import ErrorBoundary from "./components/shared/ErrorBoundary.jsx";
import "./styles.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>
);
