/* global firebaseConfig */
window.Cloud = (() => {
  const sdkBase = "https://www.gstatic.com/firebasejs/13.4.0/";
  const collections = new Set(["athletes", "cycles", "sessions", "exercises"]);
  const maxBytes = 50 * 1024 * 1024;
  const videoTypes = new Set(["video/mp4", "video/webm", "video/quicktime"]);
  const versions = new Map();
  let auth, db, files, authSDK, dbSDK, storageSDK;

  async function init(onChange) {
    if (!window.firebaseConfig) {
      onChange(null);
      return;
    }
    const modules = await Promise.all(["app", "auth", "firestore", "storage"].map(
      name => import(sdkBase + "firebase-" + name + ".js")
    ));
    const app = modules[0].initializeApp(firebaseConfig);
    [, authSDK, dbSDK, storageSDK] = modules;
    auth = authSDK.getAuth(app);
    auth.languageCode = "pt-BR";
    db = dbSDK.getFirestore(app);
    files = storageSDK.getStorage(app);
    return authSDK.onAuthStateChanged(auth, user => {
      versions.clear();
      onChange(user);
    });
  }

  function owner() {
    const uid = auth?.currentUser?.uid;
    if (!uid) throw new Error("Entre com sua conta Google.");
    return uid;
  }

  function collection(name) {
    if (!collections.has(name)) throw new Error("Coleção inválida.");
    return dbSDK.collection(db, "coaches", owner(), name);
  }

  async function login() {
    if (!auth) throw new Error("Configure o Firebase para usar o login Google.");
    return authSDK.signInWithPopup(auth, new authSDK.GoogleAuthProvider());
  }

  async function list(name) {
    const uid = owner();
    const docs = await dbSDK.getDocs(collection(name));
    if (uid !== owner()) throw new Error("A conta mudou. Reabra a tela.");
    return docs.docs.map(snapshot => {
      const { _revision = 0, ...data } = snapshot.data();
      versions.set(snapshot.ref.path, _revision);
      return { ...data, id: snapshot.id };
    });
  }

  async function put(name, record) {
    if (typeof record?.id !== "string" || !record.id || record.id.includes("/")) {
      throw new Error("Identificador inválido.");
    }
    const doc = dbSDK.doc(collection(name), record.id);
    const expected = versions.get(doc.path);
    await dbSDK.runTransaction(db, async tx => {
      const previous = await tx.get(doc);
      if (previous.exists() ? (previous.data()._revision ?? 0) !== expected : expected !== undefined) {
        throw new Error("Este registro mudou em outra tela. Recarregue antes de editar.");
      }
      tx.set(doc, { ...record, _revision: (expected ?? 0) + 1 });
    });
    versions.set(doc.path, (expected ?? 0) + 1);
  }

  async function upload(file) {
    if (!videoTypes.has(file?.type) || file.size <= 0 || file.size > maxBytes) {
      throw new Error("Escolha um vídeo MP4, WebM ou MOV de até 50 MiB.");
    }
    const path = "coaches/" + owner() + "/videos/" + crypto.randomUUID();
    await storageSDK.uploadBytes(storageSDK.ref(files, path), file, { contentType: file.type });
    return path;
  }

  async function video(path) {
    if (!path?.startsWith("coaches/" + owner() + "/videos/")) {
      throw new Error("Vídeo indisponível para esta conta.");
    }
    const blob = await storageSDK.getBlob(storageSDK.ref(files, path), maxBytes);
    return URL.createObjectURL(blob);
  }

  return { init, login, logout: () => authSDK.signOut(auth), list, put, upload, video };
})();
