import api from "../lib/api";
import { currentManagementArea, type ManagementArea } from "./managementAccess.service";
import type {
  GetSiteLocationsParams,
  SiteLocation,
  SiteLocationFormValues,
} from "../types/admin/siteLocation";

const readPath = (area?: "personal" | ManagementArea) => {
  if (area) return area === "personal" ? "/site-locations" : managementPath(area);
  const page = typeof window === "undefined" ? "" : window.location.pathname;
  return /^\/(?:workspace\/(?:team|hr)(?:\/|-|$)|(?:super-admin|admin)(?:\/|$))/.test(page)
    ? managementPath() : "/site-locations";
};
const managementPath = (area: ManagementArea = currentManagementArea()) => `/${area}/locations/site-locations`;
const managementListRequests = new Map<ManagementArea, Promise<SiteLocation[]>>();

export const siteLocationService = {
  getManagementPermissions(siteLocationId: number, area: ManagementArea) {
    return api.get<{can_manage: boolean; is_assigned: boolean}>(`${managementPath(area)}/${siteLocationId}/management-permissions`);
  },
  deactivateSiteLocation(siteLocationId: number, area: ManagementArea) {
    return api.delete(`${managementPath(area)}/${siteLocationId}`);
  },
  getManagementSiteLocations(area: ManagementArea = currentManagementArea()): Promise<SiteLocation[]> {
    const existing = managementListRequests.get(area);
    if (existing) return existing;
    const request = api.get<SiteLocation[]>(`${managementPath(area)}/`, {
      limit: 1000, include_permissions: true,
    }).finally(() => { managementListRequests.delete(area); });
    managementListRequests.set(area, request);
    return request;
  },

  async getSiteLocations(
    params?: GetSiteLocationsParams,
    area?: "personal" | ManagementArea,
  ): Promise<SiteLocation[]> {
    return api.get<SiteLocation[]>(`${readPath(area)}/`, params);
  },

  async getActiveSiteLocations(area?: "personal" | ManagementArea): Promise<SiteLocation[]> {
    return api.get<SiteLocation[]>(`${readPath(area)}/`, {
      is_active: true,
      limit: 1000,
    });
  },

  async getSiteLocationById(siteLocationId: number, area?: "personal" | ManagementArea): Promise<SiteLocation> {
    return api.get<SiteLocation>(`${readPath(area)}/${siteLocationId}`);
  },

  async createSiteLocation(
    payload: SiteLocationFormValues,
    area: ManagementArea = currentManagementArea(),
  ): Promise<SiteLocation> {
    return api.post<SiteLocation>(`${managementPath(area)}/`, payload);
  },

  async updateSiteLocation(
    siteLocationId: number,
    payload: Partial<SiteLocationFormValues>,
    area: ManagementArea = currentManagementArea(),
  ): Promise<SiteLocation> {
    return api.patch<SiteLocation>(`${managementPath(area)}/${siteLocationId}`, payload);
  },

  async deleteSiteLocation(
    siteLocationId: number,
    updated_by: string,
    area: ManagementArea = currentManagementArea(),
  ): Promise<SiteLocation> {
    return api.delete<SiteLocation>(`${managementPath(area)}/${siteLocationId}`, {
      updated_by,
    });
  },
};
