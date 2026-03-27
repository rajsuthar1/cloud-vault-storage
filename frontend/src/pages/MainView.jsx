import React, { useState, useRef } from 'react';
import { 
  HardDrive, Star, Trash2, LogOut, Settings, 
  Plus, FolderPlus, FileUp, ChevronDown, ShieldCheck 
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Breadcrumbs from '../components/Breadcrumbs';
import FileGrid from '../components/FileGrid';
import SearchBar from '../components/SearchBar';
import UploadModal from '../components/UploadModal'; // Added this
import storageService from '../services/storageService';
import toast from 'react-hot-toast';

const MainView = () => {
  const { user, logout, storageStats, refreshStats } = useAuth(); // Use refreshStats from context
  const [currentFolderId, setCurrentFolderId] = useState(null);
  const [path, setPath] = useState([{ id: null, name: 'My Drive' }]);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState('drive');
  const [showNewMenu, setShowNewMenu] = useState(false);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false); // Added state
  const [refreshTrigger, setRefreshTrigger] = useState(0); 
  
  // --- Navigation Logic ---
  const handleNavigate = (folderId, folderName = null) => {
    if (folderId === null) {
      setPath([{ id: null, name: 'My Drive' }]);
    } else if (folderName) {
      const existingIndex = path.findIndex(p => p.id === folderId);
      if (existingIndex !== -1) {
        setPath(path.slice(0, existingIndex + 1));
      } else {
        setPath(prev => [...prev, { id: folderId, name: folderName }]);
      }
    }
    setCurrentFolderId(folderId);
    setSearchQuery('');
    setShowNewMenu(false);
  };

  // --- Action Handlers ---
  const handleCreateFolder = async () => {
    const name = prompt("Enter folder name:");
    if (!name) return;

    try {
      await storageService.createFolder(name, currentFolderId);
      toast.success(`Folder "${name}" created`);
      setRefreshTrigger(prev => prev + 1);
    } catch (err) {
      toast.error("Could not create folder");
    } finally {
      setShowNewMenu(false);
    }
  };

  const onUploadSuccess = () => {
    toast.success("Upload session completed!");
    refreshStats(); // This updates the 10GB storage bar in the sidebar
    setRefreshTrigger(prev => prev + 1); // This reloads the FileGrid to show new files
  };

  const navItems = [
    { id: 'drive', label: 'My Drive', icon: HardDrive },
    { id: 'starred', label: 'Starred', icon: Star },
    { id: 'trash', label: 'Trash', icon: Trash2 },
  ];

  const storagePercent = storageStats?.percent || 0;

  return (
    <div className="flex h-screen bg-white font-sans text-gray-900 overflow-hidden">
      
      {/* 1. Sidebar */}
      <aside className="w-64 border-r border-gray-100 flex flex-col p-4 bg-[#f8fafc]">
        <div className="flex items-center gap-3 px-2 mb-8">
          <div className="bg-blue-600 p-2 rounded-xl shadow-lg shadow-blue-200">
            <HardDrive className="text-white" size={20} />
          </div>
          <h1 className="text-xl font-black tracking-tight text-gray-900">CloudDrive</h1>
        </div>

        {/* New Button & Dropdown */}
        <div className="relative mb-6">
          <button 
            onClick={() => setShowNewMenu(!showNewMenu)}
            className="flex items-center gap-2 bg-white border border-gray-200 hover:border-blue-300 hover:shadow-md transition-all px-4 py-3 rounded-2xl w-full font-bold text-sm text-gray-700"
          >
            <Plus className="text-blue-600" size={20} />
            <span>New</span>
            <ChevronDown size={14} className={`ml-auto text-gray-400 transition-transform ${showNewMenu ? 'rotate-180' : ''}`} />
          </button>

          {showNewMenu && (
            <div className="absolute top-full left-0 w-full mt-2 bg-white border border-gray-100 rounded-2xl shadow-xl z-50 py-2">
              <button onClick={handleCreateFolder} className="flex items-center gap-3 w-full px-4 py-2 text-sm hover:bg-gray-50 text-gray-600">
                <FolderPlus size={18} /> New Folder
              </button>
              <button 
                onClick={() => { setIsUploadModalOpen(true); setShowNewMenu(false); }} 
                className="flex items-center gap-3 w-full px-4 py-2 text-sm hover:bg-gray-50 text-gray-600 border-t border-gray-50"
              >
                <FileUp size={18} /> Upload Files
              </button>
            </div>
          )}
        </div>

        <nav className="space-y-1 flex-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => { setActiveTab(item.id); handleNavigate(null); }}
              className={`flex items-center gap-3 w-full px-4 py-2.5 rounded-xl text-sm font-bold transition-all ${
                activeTab === item.id ? "bg-blue-600 text-white shadow-lg shadow-blue-100" : "text-gray-500 hover:bg-gray-100"
              }`}
            >
              <item.icon size={18} /> {item.label}
            </button>
          ))}
          
          {user?.is_admin && (
            <button 
              onClick={() => window.location.href = '/admin'}
              className="flex items-center gap-3 w-full px-4 py-2.5 rounded-xl text-sm font-bold text-indigo-600 hover:bg-indigo-50 mt-4"
            >
              <ShieldCheck size={18} /> Admin Panel
            </button>
          )}
        </nav>

        {/* Storage Stats Card */}
        <div className="mt-auto pt-6 border-t border-gray-100">
          <div className="p-4 bg-white rounded-2xl border border-gray-100 mb-4">
            <div className="flex justify-between items-center mb-2">
              <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Storage</span>
              <span className="text-[10px] font-bold text-blue-600">{storagePercent.toFixed(1)}%</span>
            </div>
            <div className="w-full bg-gray-100 rounded-full h-1.5 mb-2 overflow-hidden">
              <div className="h-full bg-blue-600 transition-all duration-500" style={{ width: `${storagePercent}%` }} />
            </div>
            <p className="text-[10px] text-gray-500 font-medium">
              {storageStats?.used_formatted || '0 Bytes'} of {storageStats?.limit_formatted || '10 GB'}
            </p>
          </div>

          <button onClick={logout} className="flex items-center gap-3 w-full px-4 py-2.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-xl text-sm font-bold transition-all">
            <LogOut size={18} /> Sign Out
          </button>
        </div>
      </aside>

      {/* 2. Main Content */}
      <main className="flex-1 flex flex-col min-w-0 bg-white">
        <header className="h-20 border-b border-gray-50 flex items-center px-8 gap-8 justify-between">
          <SearchBar onSearch={setSearchQuery} />
          
          <div className="flex items-center gap-3 pl-4">
            <div className="text-right hidden sm:block">
              <p className="text-xs font-bold text-gray-900">{user?.full_name || 'User'}</p>
              <p className="text-[10px] text-gray-400 uppercase font-black">{user?.is_admin ? 'Admin' : 'Free User'}</p>
            </div>
            <div className="h-10 w-10 rounded-2xl bg-blue-600 flex items-center justify-center text-white text-xs font-black shadow-lg shadow-blue-100">
              {user?.email?.substring(0, 2).toUpperCase() || 'AD'}
            </div>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-8">
          <div className="max-w-7xl mx-auto">
            <div className="mb-8">
              <h2 className="text-2xl font-black text-gray-900 mb-4 tracking-tight capitalize">
                {searchQuery ? `Results for "${searchQuery}"` : activeTab === 'drive' ? 'My Drive' : activeTab}
              </h2>
              {!searchQuery && activeTab === 'drive' && (
                <Breadcrumbs items={path} onNavigate={(id) => handleNavigate(id)} />
              )}
            </div>

            <FileGrid 
              currentFolderId={currentFolderId} 
              searchQuery={searchQuery}
              viewMode={activeTab}
              refreshTrigger={refreshTrigger}
              onFolderClick={(id, name) => handleNavigate(id, name)}
            />
          </div>
        </div>
      </main>

      {/* Modern Multi-File Upload Modal */}
      <UploadModal 
        isOpen={isUploadModalOpen} 
        onClose={() => setIsUploadModalOpen(false)} 
        onUploadComplete={onUploadSuccess}
        folderId={currentFolderId}
      />
    </div>
  );
};

export default MainView;