// Notifications kept in memory, and a transaction to write them in.
import {
  StaleWriteError,
  transactionHandles,
  type Delivery,
  type Notification,
  type NotificationDraft,
  type NotificationRepository,
  type Transaction,
} from "../../src";

export type Saved = Notification & Readonly<{ delivery?: Delivery; savedSecondsAgo?: number }>;

export function inMemory() {
  const saved = new Map<string, Saved>();
  const handles = transactionHandles<null>();
  // How many transactions are open, to see what is done outside them all.
  let open = 0;
  const transaction: Transaction = {
    async run(work) {
      open += 1;
      try {
        return await handles.use(null, work);
      } finally {
        open -= 1;
      }
    },
  };
  const put = (id: string, change: Partial<Saved> = {}) =>
    saved.set(id, {
      id,
      version: 1,
      status: "queued",
      recipientEmail: "volunteer@example.test",
      templateKey: "a.template",
      data: {},
      ...change,
    });
  const notifications: NotificationRepository<string> = {
    async add(context, draft: NotificationDraft<string>) {
      handles.stateOf(context);
      if (draft.dedupeKey && saved.has(draft.dedupeKey)) return undefined;
      const id = draft.dedupeKey ?? `n${saved.size + 1}`;
      put(id, draft);
      return id;
    },
    async find(context, id) {
      handles.stateOf(context);
      return saved.get(id);
    },
    async listPage() {
      return [];
    },
    async record(context, read, delivery) {
      handles.stateOf(context);
      const current = saved.get(read.id);
      if (current?.version !== read.version) throw new StaleWriteError();
      saved.set(read.id, {
        ...current,
        version: read.version + 1,
        status: delivery.status,
        delivery,
      });
    },
    async queuedOlderThan(context, templateKeys, seconds) {
      handles.stateOf(context);
      return [...saved.values()]
        .filter(
          ({ status, templateKey }) => status === "queued" && templateKeys.includes(templateKey),
        )
        .filter(({ savedSecondsAgo = 0 }) => savedSecondsAgo >= seconds)
        .map(({ id }) => id);
    },
  };
  return { saved, put, transaction, notifications, isOpen: () => open > 0 };
}
