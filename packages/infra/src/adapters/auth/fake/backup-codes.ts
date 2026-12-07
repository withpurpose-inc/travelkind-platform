// A second step's backup codes.
import { randomUUID } from "node:crypto";

const BACKUP_CODES = 10;

export const newBackupCodes = () => Array.from({ length: BACKUP_CODES }, () => randomUUID());
