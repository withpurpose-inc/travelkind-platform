import Image from "next/image";
import { WIDE_QUERY } from "./breakpoint";
import { PageLink } from "./page-link";

// The official logo, unchanged, beside the TRAVELKIND wordmark (D15).
// The sizes in imageSizes are the --logo-width tokens.
export const LOGO = { src: "/brand/travelkind-main-logo.png", width: 1264, height: 704 } as const;

const VARIANTS = {
  header: {
    image: "w-(--logo-width-narrow) wide:w-(--logo-width)",
    imageSizes: `${WIDE_QUERY} 78px, 60px`,
    loading: "eager",
    wordmark: "text-wordmark-narrow wide:text-wordmark",
  },
  footer: {
    image: "w-(--logo-width-narrow)",
    imageSizes: "60px",
    loading: "lazy",
    wordmark: "text-wordmark-footer-narrow wide:text-wordmark-footer",
  },
} as const;

type Props = Readonly<{ href: string; label: string; variant: keyof typeof VARIANTS }>;

export function BrandLockup({ href, label, variant }: Props) {
  const style = VARIANTS[variant];
  return (
    <PageLink
      href={href}
      aria-label={label}
      className="tap-target shrink-0 gap-2.5 leading-none text-ink wide:gap-3.5"
    >
      <Image
        {...LOGO}
        alt=""
        sizes={style.imageSizes}
        loading={style.loading}
        className={`h-auto ${style.image}`}
      />
      <span
        aria-hidden="true"
        className={`flex whitespace-nowrap font-wordmark leading-none [font-synthesis:none] ${style.wordmark}`}
      >
        <b className="font-bold">TRAVEL</b>
        <span className="font-light">KIND</span>
      </span>
    </PageLink>
  );
}
