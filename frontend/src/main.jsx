import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css'; 
import { Toaster } from 'react-hot-toast';
import axios from 'axios';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// 1. Global Axios Configuration
// This solves the 404 error by pointing all requests to your FastAPI server
axios.defaults.baseURL = 'http://localhost:8000'; 

// 2. Initialize React Query Client
// This is required for FileGrid.jsx to fetch your files
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
      <Toaster 
        position="top-right" 
        toastOptions={{
          duration: 3000,
          style: {
            borderRadius: '12px',
            background: '#333',
            color: '#fff',
          },
        }}
      />
    </QueryClientProvider>
  </React.StrictMode>
);