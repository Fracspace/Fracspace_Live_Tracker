/**
 * Picks the data source from VITE_DATA_SOURCE ('mock' by default).
 * Both sources export the same functions:
 *   name                          'mock' | 'firebase'
 *   onAuthChange(cb)              cb(null | { email, isAdmin }) → unsubscribe
 *   signIn(email, password)       throws Error with a readable message
 *   signOut()
 *   subscribeStatus(onData, onError)  onData({ [uid]: rawStatus }) → unsubscribe
 *   lookupUsers(ids)              → [{ _id, name, email, phoneNumber, ... }]
 * The firebase module is loaded only when chosen, so mock mode needs no config.
 */
const wanted = import.meta.env.VITE_DATA_SOURCE === 'firebase' ? 'firebase' : 'mock';

export const loadSource = () =>
  wanted === 'firebase' ? import('./firebase.js') : import('./mock.js');
