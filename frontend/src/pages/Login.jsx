import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { HardDrive, Lock, Mail, Loader2, ArrowRight } from 'lucide-react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext'; 
import toast from 'react-hot-toast';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  
  const navigate = useNavigate();
  const { login } = useAuth(); 

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    try {
      // 1. Prepare Form Data (FastAPI requires x-www-form-urlencoded)
      const params = new URLSearchParams();
      params.append('username', email); // FastAPI OAuth2 uses 'username'
      params.append('password', password);

      // 2. Call backend using the FULL URL to avoid 404 proxy issues
      // Replace localhost:8000 with your actual production backend URL later
      const response = await axios.post('http://localhost:8000/api/auth/login', params, {
        headers: { 
          'Content-Type': 'application/x-www-form-urlencoded' 
        }
      });

      // 3. Save token via AuthContext
      if (response.data.access_token) {
        await login(response.data.access_token);
        toast.success("Welcome back!");
        navigate('/', { replace: true });
      }
      
    } catch (err) {
      console.error("Detailed Login Error:", err.response);
      
      // Handle different error states
      if (!err.response) {
        setError("Network error: Is your backend server running on port 8000?");
      } else if (err.response.status === 404) {
        setError("Endpoint not found (404). Check your backend routes.");
      } else {
        const serverMessage = err.response?.data?.detail;
        setError(typeof serverMessage === 'string' ? serverMessage : 'Invalid email or password.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center p-4 font-sans">
      <div className="max-w-md w-full animate-in fade-in slide-in-from-bottom-4 duration-700">
        
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-blue-600 shadow-xl shadow-blue-200 mb-4">
            <HardDrive className="text-white" size={32} />
          </div>
          <h1 className="text-3xl font-black text-gray-900 tracking-tight">CloudDrive</h1>
          <p className="text-gray-500 mt-2 font-medium">Secure storage for your digital life</p>
        </div>

        <div className="bg-white rounded-3xl shadow-soft border border-gray-100 p-8 md:p-10">
          <h2 className="text-xl font-bold text-gray-800 mb-6 text-center">Sign In</h2>

          {error && (
            <div className="mb-6 p-4 bg-red-50 text-red-600 text-xs font-bold rounded-2xl border border-red-100 flex items-center gap-2 animate-pulse">
              <span className="w-1.5 h-1.5 bg-red-600 rounded-full shrink-0" />
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-1">
              <label className="text-[10px] font-black uppercase tracking-widest text-gray-400 ml-1">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                <input
                  type="email"
                  placeholder="admin@clouddrive.com"
                  className="w-full pl-12 pr-4 py-3.5 bg-gray-50 border border-gray-100 rounded-2xl focus:bg-white focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none transition-all text-sm"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between items-center ml-1">
                <label className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                  Password
                </label>
                <Link to="/forgot-password" size={10} className="text-[10px] font-bold text-blue-600 hover:underline uppercase tracking-widest">
                  Forgot?
                </Link>
              </div>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                <input
                  type="password"
                  placeholder="••••••••"
                  className="w-full pl-12 pr-4 py-3.5 bg-gray-50 border border-gray-100 rounded-2xl focus:bg-white focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none transition-all text-sm"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-blue-600 text-white py-4 rounded-2xl font-bold hover:bg-blue-700 active:scale-[0.98] transition-all flex items-center justify-center shadow-blue-glow disabled:opacity-70 group"
            >
              {isLoading ? (
                <Loader2 className="animate-spin" size={20} />
              ) : (
                <>
                  Enter Dashboard
                  <ArrowRight className="ml-2 group-hover:translate-x-1 transition-transform" size={18} />
                </>
              )}
            </button>
          </form>

          <div className="relative my-8 text-center">
            <hr className="border-gray-100" />
            <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-white px-4 text-[10px] font-black text-gray-400 uppercase tracking-widest">
              Or continue with
            </span>
          </div>

          <button 
            type="button"
            className="w-full border border-gray-200 py-3.5 rounded-2xl font-bold text-gray-700 hover:bg-gray-50 transition-colors flex items-center justify-center gap-3 text-sm"
          >
            <img src="https://www.svgrepo.com/show/355037/google.svg" className="w-5 h-5" alt="Google" />
            Sign in with Google
          </button>
        </div>

        <p className="text-center mt-8 text-sm text-gray-500">
          New to CloudDrive? <Link to="/register" className="text-blue-600 font-bold hover:underline">Create an account</Link>
        </p>
      </div>
    </div>
  );
};

export default Login;