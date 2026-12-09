import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import { app } from './lib/firebaseAuth';
export { auth } from './lib/firebaseAuth';

export const db = getFirestore(app);
export const storage = getStorage(app);
