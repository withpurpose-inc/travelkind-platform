// The backup codes, and the ways to keep them.
import { accountCopy } from "@/features/account/copy";
import { BACKUP_FILE, backupHref, type SetupShown } from "@/features/account/second-step-setup";
import { SECONDARY_STYLE } from "@/ui/action-style";
import { CopyButton } from "@/ui/copy-button";
import { HandoffLink } from "@/ui/handoff-link";

const { setUp } = accountCopy.secondStep;

export function SetupBackupCodes({ setup }: Readonly<{ setup: SetupShown }>) {
  return (
    <>
      <p className="mb-4 text-note">{setUp.backupBody}</p>
      <ul className="mb-3 grid grid-cols-[repeat(auto-fill,minmax(min(6.5rem,100%),1fr))] gap-x-4 gap-y-1 rounded-control bg-sunken p-4 font-mono text-small">
        {setup.backupCodes.map((code) => (
          <li key={code} className="break-all">
            {code}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-3">
        <HandoffLink href={backupHref(setup)} download={BACKUP_FILE} className={SECONDARY_STYLE}>
          {setUp.download}
        </HandoffLink>
        <CopyButton
          text={setup.backupCodes.join("\n")}
          label={setUp.copyCodes}
          copied={setUp.copied}
          failed={setUp.notCopied}
        />
      </div>
    </>
  );
}
