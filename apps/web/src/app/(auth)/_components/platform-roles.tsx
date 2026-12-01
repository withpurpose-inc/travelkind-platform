// What the platform's roles are, under the account forms.
import { accountCopy } from "@/features/account/copy";

export function PlatformRoles() {
  const { legal, platform } = accountCopy;
  return (
    <>
      <p className="mt-5 text-eyebrow">{legal}</p>
      <h2 className="mt-8 mb-2.5 border-t border-line pt-5 text-step font-medium">
        {platform.title}
      </h2>
      {[platform.now, platform.later].map(([when, which]) => (
        <p key={when} className="mb-2 text-caption">
          <strong>{when}</strong> {which}
        </p>
      ))}
      <p className="mt-4 border-t border-line pt-4 text-eyebrow">{platform.admin}</p>
    </>
  );
}
