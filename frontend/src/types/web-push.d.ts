// web-push ships no types; only the call the sender makes is declared.
declare module "web-push" {
  export function sendNotification(
    subscription: object,
    payload: string,
    options: object,
  ): Promise<{ statusCode?: number }>;
}
