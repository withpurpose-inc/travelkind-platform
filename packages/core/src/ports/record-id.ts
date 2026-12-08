// Whether something could be the ID of a record. IDs come from addresses and
// forms, which anyone can write, and the database fails on what is no ID.
import { z } from "zod";

export const isRecordId = (value: string) => z.guid().safeParse(value).success;
