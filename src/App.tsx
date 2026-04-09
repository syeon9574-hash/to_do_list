/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef } from 'react';
import { 
  auth, 
  db, 
  googleProvider, 
  signInWithPopup, 
  signOut, 
  onAuthStateChanged, 
  collection, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  query, 
  where, 
  orderBy, 
  onSnapshot,
  Timestamp,
  User
} from './firebase';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Plus, 
  Trash2, 
  CheckCircle2, 
  Circle, 
  LogOut, 
  LogIn, 
  Calendar as CalendarIcon,
  Check,
  X,
  Loader2
} from 'lucide-react';
import { cn } from './lib/utils';
import { format } from 'date-fns';

interface Todo {
  id: string;
  text: string;
  completed: boolean;
  userId: string;
  createdAt: Timestamp;
}

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: any;
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [todos, setTodos] = useState<Todo[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [loading, setLoading] = useState(true);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFirestoreError = (error: unknown, operationType: OperationType, path: string | null) => {
    const errInfo: FirestoreErrorInfo = {
      error: error instanceof Error ? error.message : String(error),
      authInfo: {
        userId: auth.currentUser?.uid,
        email: auth.currentUser?.email,
      },
      operationType,
      path
    };
    console.error('Firestore Error: ', JSON.stringify(errInfo));
    setError("데이터를 처리하는 중 오류가 발생했습니다. 권한을 확인해주세요.");
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setUser(user);
      setIsAuthReady(true);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!isAuthReady || !user) {
      setTodos([]);
      return;
    }

    const path = 'todos';
    const q = query(
      collection(db, path),
      where('userId', '==', user.uid),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const todoList: Todo[] = [];
      snapshot.forEach((doc) => {
        todoList.push({ id: doc.id, ...doc.data() } as Todo);
      });
      setTodos(todoList);
      setError(null);
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, path);
    });

    return () => unsubscribe();
  }, [user, isAuthReady]);

  const handleLogin = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      console.error(err);
      setError("로그인에 실패했습니다.");
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (err) {
      console.error(err);
    }
  };

  const addTodo = async (e: any) => {
    e.preventDefault();
    if (!inputValue.trim() || !user) return;

    const path = 'todos';
    try {
      await addDoc(collection(db, path), {
        text: inputValue.trim(),
        completed: false,
        userId: user.uid,
        createdAt: Timestamp.now()
      });
      setInputValue('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const toggleTodo = async (id: string, completed: boolean) => {
    const path = `todos/${id}`;
    try {
      await updateDoc(doc(db, 'todos', id), {
        completed: !completed
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const deleteTodo = async (id: string) => {
    const path = `todos/${id}`;
    try {
      await deleteDoc(doc(db, 'todos', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FFF5F7] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#FF85A1]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FFF5F7] text-[#4A1D24] font-sans selection:bg-[#FF85A1] selection:text-white">
      {/* Header */}
      <header className="max-w-2xl mx-auto pt-12 px-6 flex justify-between items-end">
        <div>
          <h1 className="text-4xl font-serif font-medium tracking-tight text-[#4A1D24]">
            Smart TODO
          </h1>
          <p className="text-sm text-[#FF85A1] mt-1 font-medium uppercase tracking-wider">
            {format(new Date(), 'EEEE, MMMM do')}
          </p>
        </div>
        {user ? (
          <div className="flex items-center gap-4">
            <img 
              src={user.photoURL || ''} 
              alt={user.displayName || ''} 
              className="w-10 h-10 rounded-full border-2 border-white shadow-sm"
              referrerPolicy="no-referrer"
            />
            <button 
              onClick={handleLogout}
              className="p-2 hover:bg-white/50 rounded-full transition-colors text-[#FF85A1]"
              title="Logout"
            >
              <LogOut size={20} />
            </button>
          </div>
        ) : (
          <button 
            onClick={handleLogin}
            className="flex items-center gap-2 px-4 py-2 bg-[#FF85A1] text-white rounded-full hover:bg-[#FF6B8E] transition-all shadow-md hover:shadow-lg font-medium text-sm"
          >
            <LogIn size={16} />
            Google Login
          </button>
        )}
      </header>

      <main className="max-w-2xl mx-auto px-6 py-12">
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-100 text-red-600 rounded-2xl text-sm flex items-center justify-between">
            <span>{error}</span>
            <button onClick={() => setError(null)}><X size={16} /></button>
          </div>
        )}

        {!user ? (
          <div className="text-center py-24 bg-white rounded-[32px] shadow-sm border border-[#FF85A1]/10">
            <div className="w-16 h-16 bg-[#FFF5F7] rounded-full flex items-center justify-center mx-auto mb-6">
              <CalendarIcon className="text-[#FF85A1]" size={32} />
            </div>
            <h2 className="text-2xl font-serif mb-2">시작하려면 로그인하세요</h2>
            <p className="text-[#FF85A1]/70 max-w-xs mx-auto">
              할 일을 관리하고 기기 간에 동기화하려면 구글 계정으로 로그인해 주세요.
            </p>
          </div>
        ) : (
          <div className="space-y-8">
            {/* Input Section */}
            <form onSubmit={addTodo} className="relative group">
              <input 
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder="무엇을 해야 하나요?"
                className="w-full bg-white px-6 py-5 rounded-[24px] shadow-sm border border-transparent focus:border-[#FF85A1]/30 focus:outline-none transition-all placeholder:text-[#FF85A1]/30 text-lg"
              />
              <button 
                type="submit"
                disabled={!inputValue.trim()}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-3 bg-[#FF85A1] text-white rounded-2xl disabled:opacity-30 disabled:cursor-not-allowed hover:bg-[#FF6B8E] transition-all shadow-sm"
              >
                <Plus size={24} />
              </button>
            </form>

            {/* Stats */}
            <div className="flex gap-4">
              <div className="flex-1 bg-white p-6 rounded-[24px] shadow-sm border border-[#FF85A1]/10">
                <p className="text-xs font-bold uppercase tracking-widest text-[#FF85A1]/50 mb-1">Total</p>
                <p className="text-3xl font-serif">{todos.length}</p>
              </div>
              <div className="flex-1 bg-white p-6 rounded-[24px] shadow-sm border border-[#FF85A1]/10">
                <p className="text-xs font-bold uppercase tracking-widest text-[#FF85A1]/50 mb-1">Completed</p>
                <p className="text-3xl font-serif">{todos.filter(t => t.completed).length}</p>
              </div>
            </div>

            {/* Todo List */}
            <div className="space-y-3">
              <AnimatePresence mode="popLayout">
                {todos.map((todo) => (
                  <motion.div
                    key={todo.id}
                    layout
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className={cn(
                      "group flex items-center gap-4 bg-white p-4 rounded-[20px] shadow-sm border border-[#FF85A1]/10 transition-all",
                      todo.completed && "opacity-60"
                    )}
                  >
                    <button 
                      onClick={() => toggleTodo(todo.id, todo.completed)}
                      className={cn(
                        "w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all",
                        todo.completed 
                          ? "bg-[#FF85A1] border-[#FF85A1] text-white" 
                          : "border-[#FF85A1]/20 hover:border-[#FF85A1]/40"
                      )}
                    >
                      {todo.completed && <Check size={14} strokeWidth={4} />}
                    </button>
                    
                    <span className={cn(
                      "flex-1 text-lg transition-all",
                      todo.completed && "line-through text-[#FF85A1]/40"
                    )}>
                      {todo.text}
                    </span>

                    <button 
                      onClick={() => deleteTodo(todo.id)}
                      className="opacity-0 group-hover:opacity-100 p-2 text-red-300 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
                    >
                      <Trash2 size={18} />
                    </button>
                  </motion.div>
                ))}
              </AnimatePresence>

              {todos.length === 0 && (
                <div className="text-center py-12 text-[#FF85A1]/40 italic font-serif text-lg">
                  할 일이 없습니다. 새로운 할 일을 추가해 보세요.
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      <footer className="max-w-2xl mx-auto px-6 py-12 text-center">
        <p className="text-xs text-[#FF85A1]/50 font-medium uppercase tracking-[0.2em]">
          Smart TODO &copy; 2026
        </p>
      </footer>
    </div>
  );
}
