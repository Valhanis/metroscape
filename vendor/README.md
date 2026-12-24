`firebase.js` is the Firebase web SDK 13.5.1 (Apache 2.0) with only the sign-in and Firestore parts, bundled with esbuild from:

```js
export { initializeApp } from 'firebase/app';
export { getAuth, connectAuthEmulator, GoogleAuthProvider, signInWithPopup, signInWithCredential, signOut, onAuthStateChanged } from 'firebase/auth';
export { getFirestore, connectFirestoreEmulator, collection, doc, query, where, onSnapshot, getDoc, setDoc, addDoc, updateDoc, deleteDoc, writeBatch, runTransaction } from 'firebase/firestore';
```
