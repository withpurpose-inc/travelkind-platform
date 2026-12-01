import { areaStart } from "@/features/roles/area-start";

const route = areaStart("host_member");

export const generateMetadata = route.generateMetadata;
// Made whole for each request: it depends on who asks (docs/02, ADR-01).
export const instant = false;
export default route.Page;
