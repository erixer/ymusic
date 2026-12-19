import React from "react";
import { auditService } from "../../services/audit/audit.service.js";
import { AUDIT_ACTIONS, AUDIT_RESOURCES, AUDIT_STATUS } from "../../services/audit/audit.constants.js";

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    auditService.logEvent({
      action: AUDIT_ACTIONS.SYSTEM_EXCEPTION,
      resourceType: AUDIT_RESOURCES.APPLICATION,
      status: AUDIT_STATUS.ERROR,
      metadata: {
        errorName: error?.name || "Error",
        hasComponentStack: Boolean(errorInfo?.componentStack)
      }
    });
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="empty-state" role="alert">
          <b>Something went wrong</b>
          <span>Please reload the application to continue listening.</span>
          <button
            className="primary-btn small"
            type="button"
            onClick={() => window.location.reload()}
          >
            Reload MusicFlow
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default ErrorBoundary;
