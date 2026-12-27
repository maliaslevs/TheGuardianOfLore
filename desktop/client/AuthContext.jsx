// The desktop app's stand-in for src/lib/AuthContext.jsx: nobody signs in on their own computer.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { base44 } from '@/api/base44Client';

const Ctx = createContext(null), nothing = () => {};
export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null), [failed, setFailed] = useState('');
  const checkUserAuth = useCallback(() => base44.auth.me().then(setUser, (err) => setFailed(err.message)), []);
  useEffect(() => { checkUserAuth(); }, [checkUserAuth]);
  const value = useMemo(() => ({ user, isAuthenticated: !!user, isLoadingAuth: !user, isLoadingPublicSettings: false, authError: null, authChecked: !!user, appPublicSettings: {}, logout: nothing, navigateToLogin: nothing, checkUserAuth, checkAppState: checkUserAuth }), [user, checkUserAuth]);
  if (failed && !user) return <div className="fixed inset-0 flex items-center justify-center p-8 text-center">Your library could not be opened: {failed} Close the app and open it again; your safety copies are in the launcher.</div>;
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
};
export const useAuth = () => useContext(Ctx);
