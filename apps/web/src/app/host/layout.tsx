import { areaLayout } from "@/features/roles/area-frame";

export default areaLayout("host_member");

// Made whole for each request: it depends on who asks (docs/02, ADR-01).
export const instant = false;
