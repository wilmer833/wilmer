import { useState } from 'react';
import { signInWithPopup, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDoc, setDoc, collection, getDocs, limit, query } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/error-handler';
import { Snowflake } from 'lucide-react';
import { motion } from 'motion/react';
import { useNavigate } from 'react-router-dom';

export default function LoginPage() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  const handleLogin = async () => {
    setLoading(true);
    setError(null);
    try {
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      
      const userRef = doc(db, 'users', result.user.uid);
      const userSnap = await getDoc(userRef);

      if (!userSnap.exists()) {
        // Check if any users exist
        const usersQuery = query(collection(db, 'users'), limit(1));
        let usersSnap;
        try {
          usersSnap = await getDocs(usersQuery);
        } catch (err) {
          handleFirestoreError(err, OperationType.LIST, 'users');
          return;
        }
        
        // If first user, make them Admin
        const role = usersSnap?.empty ? 'Admin' : 'Vendedor';
        
        try {
          await setDoc(userRef, {
            id: result.user.uid,
            nombre: result.user.displayName || 'Usuario',
            email: result.user.email,
            rol: role,
            isActive: true,
            createdAt: new Date().toISOString()
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `users/${result.user.uid}`);
        }
      }

      navigate('/');
    } catch (err) {
      console.error(err);
      setError('Error al iniciar sesión. Por favor, intenta de nuevo.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white p-8 rounded-3xl shadow-xl shadow-slate-200 w-full max-w-md text-center"
      >
        <div className="inline-flex bg-sky-500 p-4 rounded-3xl mb-6">
          <Snowflake className="text-white w-10 h-10" />
        </div>
        <h1 className="text-3xl font-bold text-slate-800 mb-2 tracking-tight">HELADERIA POST 360</h1>
        <p className="text-slate-500 mb-10">Accede al sistema de gestión y POS</p>

        {error && (
          <div className="bg-rose-50 text-rose-600 p-4 rounded-xl mb-6 text-sm font-medium">
            {error}
          </div>
        )}

        <button
          onClick={handleLogin}
          disabled={loading}
          className={`
            w-full py-4 px-6 rounded-2xl font-bold text-white transition-all transform active:scale-95
            ${loading ? 'bg-slate-300' : 'bg-sky-500 hover:bg-sky-600 hover:shadow-lg hover:shadow-sky-200'}
            flex items-center justify-center gap-3
          `}
        >
          {loading ? (
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
            >
              <Snowflake className="w-5 h-5" />
            </motion.div>
          ) : (
            <>
              <img src="https://www.gstatic.com/firebase/anonymous-scan.png" className="w-5 h-5 hidden" alt="" />
              <span>Continuar con Google</span>
            </>
          )}
        </button>

        <p className="mt-8 text-xs text-slate-400 leading-relaxed uppercase tracking-widest font-semibold">
          Sistema Seguro para Heladerías
        </p>
      </motion.div>
    </div>
  );
}
