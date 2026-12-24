// Which Firebase project the site talks to. This isn't a secret: firestore.rules protects the data.
export const local = ['localhost', '127.0.0.1'].includes(location.hostname);
// A copy running on your own computer uses the practice emulator, never the real data.
export const config = local ? { apiKey: 'demo', projectId: 'demo-metroscape', authDomain: 'localhost' } : {
  apiKey: 'AIzaSyCqoCs-7XtqtwsEWDfrLUESJ0yKdeDEXUo',
  authDomain: 'metroscape.firebaseapp.com',
  projectId: 'metroscape',
  storageBucket: 'metroscape.firebasestorage.app',
  messagingSenderId: '461894253628',
  appId: '1:461894253628:web:1f6e81396a05cdd2e71739',
};
