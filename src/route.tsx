import type { ReactNode } from "react";
import AdminLogin from "./pages/Admin/AdminLogin";
import SuperAdminLogin from "./pages/Admin/SuperAdminLogin";
import UserLogin from "./pages/UserLogin";
import { ROUTE_PATHS, type Route, type RouteArea } from "./routeConfig";

type Props = {
  route: Route;
  area: RouteArea;
  onLoginSuccess: (empCode: string, displayName: string) => void;
  children: ReactNode;
};

export default function RouteView({ route, area, onLoginSuccess, children }: Props) {
  if (route === "login") {
    return area === "admin" ? (
      window.location.pathname === ROUTE_PATHS.superAdminLogin
        ? <SuperAdminLogin onLoginSuccess={onLoginSuccess} />
        : <AdminLogin onLoginSuccess={onLoginSuccess} />
    ) : (
      <UserLogin onLoginSuccess={onLoginSuccess} />
    );
  }

  return <>{children}</>;
}
