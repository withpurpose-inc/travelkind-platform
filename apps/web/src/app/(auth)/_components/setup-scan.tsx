// Getting the key into an authenticator app: by scanning it, by opening the app
// on this device, or by typing it.
import { accountCopy } from "@/features/account/copy";
import { keyOf, type SetupShown } from "@/features/account/second-step-setup";
import { QUIET_STYLE } from "@/ui/action-style";
import { CopyButton } from "@/ui/copy-button";
import { Disclosure } from "@/ui/disclosure";
import { HandoffLink } from "@/ui/handoff-link";
import { QrCode, type QrPicture } from "@/ui/qr-code";

const { setUp } = accountCopy.secondStep;

export function SetupScan({ setup, qr }: Readonly<{ setup: SetupShown; qr: QrPicture }>) {
  const key = keyOf(setup);
  return (
    <>
      <p className="mb-4 text-note">{setUp.keyBody}</p>
      <div className="mb-3 flex flex-col items-center gap-2">
        <QrCode picture={qr} label={setUp.qrLabel} />
        <HandoffLink href={setup.uri} className={`${QUIET_STYLE} text-center`}>
          {setUp.openApp}
        </HandoffLink>
      </div>
      <Disclosure summary={setUp.typeInstead}>
        <dl className="mb-3">
          <dt className="mb-2 text-note font-semibold">{setUp.keyLabel}</dt>
          <dd className="rounded-control bg-sunken p-3 font-mono text-small break-all">{key}</dd>
        </dl>
        <CopyButton
          text={key}
          label={setUp.copyKey}
          copied={setUp.copied}
          failed={setUp.notCopied}
        />
      </Disclosure>
    </>
  );
}
