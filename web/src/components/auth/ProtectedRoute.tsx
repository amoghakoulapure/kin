import React, { useEffect } from 'react';
import { Lock } from 'lucide-react';

interface ProtectedRouteProps {
  isAuthenticated: boolean;
  isLoading: boolean;
  requireAdmin?: boolean;
  isAdmin?: boolean;
  redirectPath?: string;
  authenticatedPath?: string;
  fallback: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Client-side route protection guard backed by verified Supabase `getClaims()`
 * and server-verified `/api/auth/me` sessions. Synchronizes browser path cleanly
 * so unauthenticated visitors are redirected to `/login` and protected screens
 * never render without verified identity.
 */
export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  isAuthenticated,
  isLoading,
  requireAdmin = false,
  isAdmin = false,
  redirectPath = '/login',
  authenticatedPath = '/workspace',
  fallback,
  children,
}) => {
  useEffect(() => {
    if (isLoading || typeof window === 'undefined') return;
    const current = window.location.pathname;
    if (!isAuthenticated && current !== redirectPath && current !== '/') {
      window.history.replaceState(null, '', redirectPath);
    } else if (isAuthenticated && (current === '/login' || current === '/')) {
      window.history.replaceState(null, '', authenticatedPath);
    }
  }, [isAuthenticated, isLoading, redirectPath, authenticatedPath]);

  if (isLoading) {
    return (
      <div className="flex h-screen w-full flex-col items-center justify-center gap-3 bg-[#F7F6F2]">
        <div className="paper-skeleton h-8 w-44 rounded-lg" />
        <div className="font-mono text-xs text-[#6B7280]">Verifying session claims…</div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <>{fallback}</>;
  }

  if (requireAdmin && !isAdmin) {
    return (
      <div className="notebook-sheet mx-auto my-12 max-w-md p-6 text-center space-y-2">
        <Lock className="mx-auto h-6 w-6 text-rose-600" />
        <h2 className="text-base font-bold text-[#17191E]">Admin Access Required</h2>
        <p className="text-xs text-[#555D70]">
          This route is restricted to workspace administrators verified server-side.
        </p>
      </div>
    );
  }

  return <>{children}</>;
};
