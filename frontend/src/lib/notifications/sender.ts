import * as impl from "./sender.mjs";

export type DispatchSummary = { queued: number; attempted: number; sent: number; retry: number; failed: number; gone: number };
export type Vapid = { subject: string; publicKey: string; privateKey: string };

export const vapidFromEnv = impl.vapidFromEnv as (env: Record<string, string | undefined>) => Vapid | null;
export const classifyFailure = impl.classifyFailure as (error: unknown) => { result: "gone" | "retry" | "failed"; code: number | null };
export const runDispatch = impl.runDispatch as (deps: {
  admin: { rpc: (name: string, args?: object) => PromiseLike<{ data: unknown; error: unknown }> };
  send: (subscription: object, payload: string, options: object) => Promise<{ statusCode?: number }>;
  vapid: Vapid;
  limit?: number;
}) => Promise<DispatchSummary>;
