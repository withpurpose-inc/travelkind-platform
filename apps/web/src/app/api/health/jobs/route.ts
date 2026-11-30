// A monitor asks this to learn whether messages are being sent (docs/02, ADR-08).
import { answerDeliveryHealth } from "@/server/health";

export const GET = answerDeliveryHealth;
