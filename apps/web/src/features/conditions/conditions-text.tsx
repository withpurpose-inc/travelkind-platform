// The words of a version, as text: whatever they hold is shown as it is, never
// as markup.
export function ConditionsText({ body }: Readonly<{ body: string }>) {
  const paragraphs = body.split(/\n{2,}/).filter((one) => one.trim());
  return (
    <div className="grid gap-4 text-small wrap-anywhere">
      {paragraphs.map((paragraph, at) => (
        <p key={at} className="whitespace-pre-wrap">
          {paragraph}
        </p>
      ))}
    </div>
  );
}
