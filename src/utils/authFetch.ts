import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../firebase';

function waitForAuthInit(timeoutMs = 2500): Promise<void> {
  if (typeof (auth as any).authStateReady === 'function') {
    return Promise.race([
      (auth as any).authStateReady() as Promise<void>,
      new Promise<void>((resolve) => setTimeout(resolve, timeoutMs)),
    ]);
  }
  if (auth.currentUser) {
    return Promise.resolve();
  }
  return new Promise<void>((resolve) => {
    const timer = setTimeout(() => {
      unsub();
      resolve();
    }, timeoutMs);
    const unsub = onAuthStateChanged(auth, () => {
      clearTimeout(timer);
      unsub();
      resolve();
    });
  });
}

export async function getAuthToken(forceRefresh = false): Promise<string | null> {
  await waitForAuthInit();
  const user = auth.currentUser;
  if (!user) return null;
  try {
    return await user.getIdToken(forceRefresh);
  } catch {
    return null;
  }
}

export async function authFetch(
  input: RequestInfo | URL,
  init: RequestInit = {}
): Promise<Response> {
  const headers = new Headers(init.headers || {});
  if (!headers.has('Authorization')) {
    const token = await getAuthToken(false);
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  }
  return fetch(input, {
    ...init,
    headers,
  });
}
