export type ManagementEmployee = {
  employee_code: string;
  first_name: string;
  last_name: string;
  department_id: number;
  division_id: number;
  department_name: string | null;
  division_name: string | null;
  field_name?: string | null;
  route_name?: string | null;
  position_name?: string | null;
  zone_name?: string | null;
  shift_name?: string | null;
  assigned_location_names?: string[];
};

export type ManagementPolicy = {
  policy_code: string;
  policy_name: string;
  policy_category: string;
  status: string;
};

export type ManagementAccessData = {
  actor: string;
  capabilities: { employee_read: boolean; policy_read: boolean };
  employees: ManagementEmployee[];
  policies: ManagementPolicy[];
};
