import GovernancePanel from "./GovernancePanel";

/** Dedicated PolicyAssignments view. The current API only provides read access. */
export default function PolicyAssignments() {
  return <GovernancePanel section="policy_assignments" />;
}
