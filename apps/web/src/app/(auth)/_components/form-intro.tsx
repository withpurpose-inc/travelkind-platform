// The heading over a form.
export function FormIntro({
  title,
  description,
}: Readonly<Record<"title" | "description", string>>) {
  return (
    <>
      <h2 className="mb-2.5 text-heading-narrow font-medium leading-subheading">{title}</h2>
      <p className="mb-6 text-note">{description}</p>
    </>
  );
}
