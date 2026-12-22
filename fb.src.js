// Ponte com o Firebase (login + banco). Gera site/fb.js com esbuild.
import { initializeApp } from "firebase/app";
import { getAuth, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signInWithEmailAndPassword, createUserWithEmailAndPassword, sendPasswordResetEmail, signOut, deleteUser } from "firebase/auth";
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, doc, onSnapshot, writeBatch, FieldPath, deleteField, getDocs, waitForPendingWrites, terminate, clearIndexedDbPersistence } from "firebase/firestore";
window.makeCloud = function(cfg){
  const app = initializeApp(cfg), auth = getAuth(app); auth.languageCode = "pt-BR";
  const db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
  const uDoc = u => doc(db,"users",u), mCol = u => collection(db,"users",u,"meses");
  const clean = async () => { await terminate(db); try{ await clearIndexedDbPersistence(db); }catch(_){} };
  return {
    onUser: cb => onAuthStateChanged(auth, cb),
    google: () => signInWithPopup(auth, new GoogleAuthProvider()),
    entrar: (e,s) => signInWithEmailAndPassword(auth,e,s),
    criar: (e,s) => createUserWithEmailAndPassword(auth,e,s),
    esqueci: e => sendPasswordResetEmail(auth,e),
    // cb(main|null, {mes:{id:tx}}, veioDoServidor)
    listen(u, cb, err){
      let main, meses, sm=false, sc=false; const go=()=>{ if(main!==undefined && meses) cb(main, meses, sm&&sc); };
      const a=onSnapshot(uDoc(u),{includeMetadataChanges:true}, s=>{ main=s.exists()?s.data():null; sm=!s.metadata.fromCache; go(); }, err);
      const b=onSnapshot(mCol(u),{includeMetadataChanges:true}, q=>{ meses={}; q.forEach(d=>meses[d.id]=d.data().tx||{}); sc=!q.metadata.fromCache; go(); }, err);
      return ()=>{ a(); b(); };
    },
    write(u, w){ // cada lançamento é gravado sozinho: dois aparelhos não apagam o que o outro anotou
      const b=writeBatch(db), mk=Object.keys(w.main);
      if(mk.length) b.set(uDoc(u), w.main, {mergeFields: mk.map(k=>new FieldPath(k))});
      for(const m in w.tx){ const o={}, f=[]; for(const id in w.tx[m]){ o[id]=w.tx[m][id]===null?deleteField():w.tx[m][id]; f.push(new FieldPath("tx",id)); } b.set(doc(mCol(u),m), {tx:o}, {mergeFields:f}); }
      return b.commit();
    },
    async sair(){ const ok=await Promise.race([waitForPendingWrites(db).then(()=>true), new Promise(r=>setTimeout(()=>r(false),5000))]); if(!ok) return false; await signOut(auth); await clean(); return true; },
    async apagarConta(u){ const last=Date.parse(auth.currentUser.metadata.lastSignInTime); if(Date.now()-last>4*6e4) throw {code:"auth/requires-recent-login"};
      const b=writeBatch(db); (await getDocs(mCol(u))).forEach(d=>b.delete(d.ref)); b.delete(uDoc(u)); await b.commit(); await deleteUser(auth.currentUser); await clean(); }
  };
};
