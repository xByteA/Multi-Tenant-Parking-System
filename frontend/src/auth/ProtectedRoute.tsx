import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "./AuthContext";
import { ErrorState } from "../components/ErrorState";
import { Spinner } from "../components/Spinner";

interface ProtectedRouteProps {
  children: ReactNode;
}

export function ProtectedRoute({
  children,
}: ProtectedRouteProps): JSX.Element {
  const { user, loading, error } = useAuth();
  if (loading) {
    return <main className="grid min-h-screen place-items-center"><Spinner /></main>;
  }
  if (error) {
    return <main className="mx-auto max-w-xl p-page-margin"><ErrorState message={error} /></main>;
  }
  return user ? <>{children}</> : <Navigate to="/login" replace />;
}
