export type TrpcTiming = {
  kind: "trpc";
  path: string;
  durationMs: number;
  status: number;
  bytes: number | null;
};

export function trpcPathFromRequest(input: RequestInfo | URL, origin = "https://local.invalid"): string {
  const raw = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
  try {
    const pathname = new URL(raw, origin).pathname;
    return pathname.replace(/^\/api\/trpc\//, "") || "trpc";
  } catch {
    return "trpc";
  }
}

export function createTrpcTiming(path: string, startedAt: number, status: number, contentLength: string | null, finishedAt = performance.now()): TrpcTiming {
  const bytes = contentLength && /^\d+$/.test(contentLength) ? Number(contentLength) : null;
  return {
    kind: "trpc",
    path,
    durationMs: Math.max(0, Math.round(finishedAt - startedAt)),
    status,
    bytes,
  };
}

export function recordTrpcTiming(timing: TrpcTiming) {
  if (typeof performance !== "undefined" && typeof performance.mark === "function") {
    performance.mark(`trpc:${timing.path}:${timing.status}`);
  }
  if (import.meta.env.DEV) {
    console.debug("[Performance]", timing);
  }
}
