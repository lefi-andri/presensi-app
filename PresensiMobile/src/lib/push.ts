// Web has the same in-app inbox; remote push is currently provided on Android.
export type PushCallbacks = { received: () => void; opened: (id: string) => void; status: (message: string, canRetry?: boolean) => void };
export function startPush(_callbacks: PushCallbacks) {
  return { stop: () => {}, retry: () => {} };
}
