import { GoogleAuthProvider, signInWithPopup, type User } from 'firebase/auth';
import { auth } from './firebase';

// Least-privilege Google Drive scopes required for GoogleDrivePanel (files CRUD + activity feed).
export const SCOPES = [
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/drive.activity.readonly',
] as const;

const provider = new GoogleAuthProvider();
for (const scope of SCOPES) {
  provider.addScope(scope);
}
provider.setCustomParameters({
  prompt: 'consent',
});

let isSigningIn = false;
// Keep OAuth access token in memory only (never persist to localStorage/sessionStorage).
let cachedAccessToken: string | null = null;

type AuthListener = (state: {
  user: User | null;
  accessToken: string | null;
}) => void;

const listeners = new Set<AuthListener>();

function notifyListeners(user: User | null, accessToken: string | null) {
  for (const listener of listeners) {
    listener({ user, accessToken });
  }
}

export const subscribeAuthState = (listener: AuthListener): (() => void) => {
  listeners.add(listener);
  listener({ user: auth.currentUser, accessToken: cachedAccessToken });
  const unsubscribe = auth.onAuthStateChanged((user) => {
    if (!user) {
      cachedAccessToken = null;
      notifyListeners(null, null);
    } else if (!isSigningIn) {
      notifyListeners(user, cachedAccessToken);
    }
  });
  return () => {
    listeners.delete(listener);
    unsubscribe();
  };
};

export const googleSignIn = async (): Promise<{
  user: User;
  accessToken: string;
} | null> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Google Drive のアクセストークンを取得できませんでした。');
    }
    cachedAccessToken = credential.accessToken;
    notifyListeners(result.user, cachedAccessToken);
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = async (): Promise<string | null> => {
  return cachedAccessToken;
};

export const clearAccessToken = () => {
  cachedAccessToken = null;
  notifyListeners(auth.currentUser, null);
};

// Disconnect Google Drive token without signing out the main Office account.
export const disconnectDrive = () => {
  clearAccessToken();
};

export const logout = async () => {
  await auth.signOut();
  cachedAccessToken = null;
  notifyListeners(null, null);
};
