// A node:test reporter for scripts/test/run.ts: writes one JSON line per
// finished test or suite (file, name, nesting, kind, time, result, and the
// error for a failure). The runner merges these from every group into one
// summary, counting tests the way node's own reporters do.

const rel = (file) => (file ? file.replace(`${process.cwd()}/`, "") : "(unknown file)");

function describe(error) {
  if (!error) return undefined;
  const cause = error.cause ?? error;
  const message = cause?.message ?? String(cause);
  const stack = typeof cause?.stack === "string" ? cause.stack.split("\n").slice(1, 6).join("\n") : "";
  return stack ? `${message}\n${stack}` : message;
}

export default async function* collect(source) {
  for await (const event of source) {
    if (event.type !== "test:pass" && event.type !== "test:fail") continue;
    const { data } = event;
    const todo = data.todo !== undefined && data.todo !== false;
    yield (
      JSON.stringify({
        file: rel(data.file),
        name: data.name,
        nesting: data.nesting,
        suite: data.details?.type === "suite",
        ms: data.details?.duration_ms ?? 0,
        result: todo ? "todo" : data.skip ? "skip" : event.type === "test:pass" ? "pass" : "fail",
        error: event.type === "test:fail" && !todo ? describe(data.details?.error) : undefined,
      }) + "\n"
    );
  }
}
