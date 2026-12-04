import { Component, ErrorInfo, ReactNode } from "react";
import { AlertTriangle, RefreshCw, RotateCcw } from "lucide-react";
import { FirestoreErrorInfo } from "../lib/firestoreErrors";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  firestoreInfo: FirestoreErrorInfo | null;
}

export default class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: "",
      firestoreInfo: null,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let parsedInfo: FirestoreErrorInfo | null = null;
    try {
      const candidate = JSON.parse(error.message);
      if (candidate && typeof candidate === "object" && "operationType" in candidate && "authInfo" in candidate) {
        parsedInfo = candidate as FirestoreErrorInfo;
      }
    } catch {
      // Standard non-JSON runtime error
    }

    return {
      hasError: true,
      errorMessage: parsedInfo ? parsedInfo.error : error.message || "An unexpected error occurred.",
      firestoreInfo: parsedInfo,
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Application ErrorBoundary caught error:", error, errorInfo);
  }

  handleReset = () => {
    this.setState({ hasError: false, errorMessage: "", firestoreInfo: null });
  };

  render() {
    if (this.state.hasError) {
      const isPermissionError =
        this.state.errorMessage.toLowerCase().includes("permission") ||
        this.state.errorMessage.toLowerCase().includes("insufficient");

      return (
        <div className="min-h-screen bg-slate-50 dark:bg-[#020617] text-slate-900 dark:text-slate-100 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl border border-rose-200 dark:border-rose-500/20 bg-white dark:bg-slate-900/90 p-6 sm:p-8 shadow-2xl space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 flex items-center justify-center text-rose-600 dark:text-rose-400 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  {isPermissionError ? "Database Access Interrupted" : "Something Went Wrong"}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {isPermissionError
                    ? "Your session could not complete a protected cloud operation. Please ensure you are signed in with a verified Google account."
                    : "The application encountered an unexpected runtime error."}
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-rose-50/70 dark:bg-black/40 border border-rose-200 dark:border-white/10 text-xs font-mono text-rose-700 dark:text-rose-300 break-words space-y-1.5">
              <div>{this.state.errorMessage}</div>
              {this.state.firestoreInfo && (
                <div className="text-[11px] text-slate-500 dark:text-slate-400 pt-1 border-t border-rose-200 dark:border-white/5">
                  Operation: <span className="text-slate-800 dark:text-slate-200">{this.state.firestoreInfo.operationType}</span>
                  {this.state.firestoreInfo.path ? (
                    <>
                      {" "}• Path: <span className="text-slate-800 dark:text-slate-200">{this.state.firestoreInfo.path}</span>
                    </>
                  ) : null}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={this.handleReset}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 border border-slate-200 dark:border-white/10 text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Try Again
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Reload Application
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
