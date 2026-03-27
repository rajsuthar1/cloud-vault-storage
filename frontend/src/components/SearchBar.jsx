import React, { useState, useEffect, useRef } from 'react';
import { Search, X, Command, Loader2 } from 'lucide-react';

const SearchBar = ({ onSearch, isLoading = false }) => {
  const [query, setQuery] = useState('');
  const inputRef = useRef(null);

  // 1. Keyboard Shortcut Logic (Global "/" or "Cmd+K" to focus)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      }
      if (e.key === '/' && document.activeElement !== inputRef.current) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // 2. Optimized Debounce (300ms)
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      onSearch(query.trim());
    }, 300);

    return () => clearTimeout(timeoutId);
  }, [query, onSearch]);

  return (
    <div className="relative w-full max-w-2xl group">
      {/* Search Icon / Loading Spinner */}
      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
        {isLoading ? (
          <Loader2 className="h-4 w-4 text-blue-500 animate-spin" />
        ) : (
          <Search className={`h-4 w-4 transition-colors ${query ? 'text-blue-500' : 'text-gray-400'}`} />
        )}
      </div>

      <input
        ref={inputRef}
        type="text"
        spellCheck="false"
        autoComplete="off"
        className="block w-full pl-10 pr-16 py-2.5 border border-gray-200 rounded-2xl bg-gray-50/50 
                   text-gray-900 placeholder-gray-400 text-sm transition-all duration-200
                   focus:bg-white focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none
                   group-hover:bg-white group-hover:border-gray-300"
        placeholder="Search files, folders..."
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />

      {/* Right Side Actions: Shortcut Hint or Clear Button */}
      <div className="absolute inset-y-0 right-0 flex items-center pr-3">
        {query ? (
          <button 
            onClick={() => {
              setQuery('');
              inputRef.current?.focus();
            }}
            className="p-1 rounded-full hover:bg-gray-100 transition-colors"
            aria-label="Clear search"
          >
            <X className="h-4 w-4 text-gray-500" />
          </button>
        ) : (
          <div className="hidden md:flex items-center space-x-1 pointer-events-none px-1.5 py-0.5 border border-gray-200 rounded-md bg-white shadow-sm">
            <Command size={10} className="text-gray-400" />
            <span className="text-[10px] font-bold text-gray-400">K</span>
          </div>
        )}
      </div>
    </div>
  );
};

export default SearchBar;