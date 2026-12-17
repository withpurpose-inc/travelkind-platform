// Notifications and their delivery.
export { giveUpAbandoned } from "./abandoned";
export { failNotification } from "./fail";
export {
  NOTIFICATION_PURPOSES,
  type LoggedNotification,
  type Notification,
  type NotificationDetails,
  type NotificationDraft,
} from "./model";
export { queueNotification, queueToUser } from "./queue";
export { queueSignInMessage, type SignInMessage } from "./queue-sign-in";
export type { DeliveryWatch, NotificationRepository } from "./repository";
export {
  carriedBy,
  NOTIFICATION_RULES,
  purposeFor,
  SIGN_IN_TEMPLATES,
  type Carried,
  type NotificationEvent,
  type SignInEvent,
} from "./rules";
export { sendNotification, type RenderMessage } from "./send";
export { sendSignInMessage } from "./send-sign-in";
export { isDeliveryStalled, STALLED_AFTER_SECONDS } from "./stalled";
export {
  isAwaitingDelivery,
  NOTIFICATION_STATUSES,
  type Delivery,
  type NotificationStatus,
} from "./state";
export { defaultEmailBlocks, emailBlockKeys } from "./wording";
