import Title from "@/components/kit/Title";
/**
 * A short message in the middle of the page: loading, not found, or an
 * error. `busy` marks a loading message for screen readers; `action` is the
 * way out (a link or buttons). `fullScreen` centers on the whole screen, for
 * pages without the site header.
 */
export default function CenteredMessage({
  eyebrow,
  title,
  children,
  action,
  busy = false,
  fullScreen = false,
}: {
  eyebrow?: string;
  title?: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
  busy?: boolean;
  fullScreen?: boolean;
}) {
  return (
    <main
      aria-busy={busy || undefined}
      className={`mx-auto flex ${fullScreen ? "min-h-screen" : "min-h-[60vh]"} max-w-md flex-col items-center justify-center gap-4 px-4 text-center`}
    >
      {eyebrow && <p className="text-3xs font-bold uppercase tracking-widest text-brand-400">{eyebrow}</p>}
      {title && (
        <Title size="message" className="text-white">
          {title}
        </Title>
      )}
      {children && <div className={title ? "text-sm text-neutral-400" : "text-sm text-neutral-500"}>{children}</div>}
      {action}
    </main>
  );
}
