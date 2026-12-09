import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';

import {webConfigForHost} from "./firebaseWebConfig";

const firebaseConfig=webConfigForHost(typeof window==="undefined"?"":window.location.hostname);

// Validate that all required config values are present
const requiredFields = ['apiKey', 'authDomain', 'projectId', 'storageBucket', 'messagingSenderId', 'appId'];
const missingFields = requiredFields.filter(field => !firebaseConfig[field as keyof typeof firebaseConfig]);

if (missingFields.length > 0) {
  console.error('Missing Firebase config fields:', missingFields);
  throw new Error(`Firebase configuration is incomplete. Missing: ${missingFields.join(', ')}`);
}

export const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

export const auth = getAuth(app);
export { onAuthStateChanged, signOut } from 'firebase/auth';
