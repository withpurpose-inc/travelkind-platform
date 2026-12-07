// Backup codes, and the ways to keep them: at setting the second step up, and
// when new ones are made.
import { accountCopy } from "@/features/account/copy";
import { BACKUP_FILE, backupHref } from "@/features/account/second-step-setup";
import { SECONDARY_STYLE } from "@/ui/action-style";
import { CopyButton } from "@/ui/copy-button";
import { HandoffLink } from "@/ui/handoff-link";

const { setUp } = accountCopy.secondStep;

export function BackupCodes({ codes }: Readonly<{ codes: ReadonlyArray<string> }>) {
  return (
    <>
      <p className="mb-4 text-note">{setUp.backupBody}</p>
      <ul className="mb-3 grid grid-cols-[repeat(auto-fill,minmax(min(6.5rem,100%),1fr))] gap-x-4 gap-y-1 rounded-control bg-sunken p-4 font-mono text-small">
        {codes.map((code) => (
          <li key={code} className="break-all">
            {code}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-3">
        <HandoffLink href={backupHref(codes)} download={BACKUP_FILE} className={SECONDARY_STYLE}>
          {setUp.download}
        </HandoffLink>
        <CopyButton
          text={codes.join("\n")}
          label={setUp.copyCodes}
          copied={setUp.copied}
          failed={setUp.notCopied}
        />
      </div>
    </>
  );
}
