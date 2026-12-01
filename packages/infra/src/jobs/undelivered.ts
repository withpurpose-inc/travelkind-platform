// What is said of a message that was given up.
export const reportUndelivered = (report: (error: Error) => void, notificationId: string) =>
  report(new Error(`Notification ${notificationId} could not be delivered`));
