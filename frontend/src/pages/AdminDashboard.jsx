import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { 
  Users, Database, ShieldAlert, Activity, 
  Search, HardDrive, Edit2, X, Check
} from 'lucide-react';
import axios from 'axios';
import storageService from '../services/storageService';
import toast from 'react-hot-toast';

const AdminDashboard = () => {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const [editingUser, setEditingUser] = useState(null);
  const [newQuota, setNewQuota] = useState('');

  // 1. Fetch System Telemetry (Aligning with storageService logic)
  const { data: stats, isLoading, isError } = useQuery({
    queryKey: ['admin-stats'],
    queryFn: async () => {
      const response = await axios.get('/admin/stats');
      return response.data;
    },
    refetchInterval: 30000, 
  });

  // 2. Mutation for updating user quotas
  const updateQuotaMutation = useMutation({
    mutationFn: ({ userId, quota }) => 
      axios.patch(`/admin/users/${userId}/quota`, { storage_quota: parseInt(quota) }),
    onSuccess: () => {
      queryClient.invalidateQueries(['admin-stats']);
      toast.success("User quota updated");
      setEditingUser(null);
    },
    onError: () => toast.error("Failed to update quota")
  });

  if (isLoading) return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gray-50">
      <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-blue-600 mb-4"></div>
      <p className="text-gray-500 font-medium">Synchronizing Telemetry...</p>
    </div>
  );

  if (isError) return (
    <div className="min-h-screen flex items-center justify-center bg-red-50 p-6">
      <div className="text-center">
        <ShieldAlert className="mx-auto text-red-500 mb-4" size={48} />
        <h2 className="text-xl font-bold text-red-900">Access Denied</h2>
        <p className="text-red-600">Administrative privileges are required to view this page.</p>
        <button onClick={() => window.location.href = '/'} className="mt-4 text-sm font-bold underline">Return to Drive</button>
      </div>
    </div>
  );

  const filteredUsers = stats.users?.filter(u => 
    u.email.toLowerCase().includes(searchTerm.toLowerCase()) || 
    u.full_name?.toLowerCase().includes(searchTerm.toLowerCase())
  ) || [];

  return (
    <div className="p-8 bg-gray-50 min-h-screen font-sans">
      {/* Header */}
      <div className="flex justify-between items-center mb-10 max-w-7xl mx-auto">
        <div>
          <h1 className="text-2xl font-black text-gray-900 flex items-center gap-3 tracking-tight">
            <div className="p-2 bg-blue-600 rounded-xl shadow-lg shadow-blue-200">
              <ShieldAlert className="text-white" size={24} />
            </div>
            Admin Control Center
          </h1>
          <p className="text-gray-500 text-sm mt-1">Real-time infrastructure & user monitoring</p>
        </div>
        <div className="bg-white border border-gray-200 px-4 py-2 rounded-2xl text-xs font-bold flex items-center gap-2 shadow-sm">
          <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
          <span className="text-gray-600 uppercase tracking-widest">System Operational</span>
        </div>
      </div>

      {/* Metrics Overview */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-10 max-w-7xl mx-auto">
        <MetricCard icon={<Users />} title="Total Accounts" value={stats.total_users} color="blue" />
        <MetricCard icon={<HardDrive />} title="Total Files" value={stats.total_files || 0} color="indigo" />
        
        <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100 md:col-span-2 flex flex-col justify-between">
          <div className="flex justify-between items-end">
            <div>
              <p className="text-gray-400 text-[10px] font-black uppercase tracking-widest">Total Cluster Usage</p>
              <p className="text-2xl font-black text-gray-800">{storageService.formatBytes(stats.total_used_all_users)}</p>
            </div>
            <p className="text-sm font-bold text-blue-600">
              {((stats.total_used_all_users / stats.system_storage_limit) * 100).toFixed(1)}% Capacity
            </p>
          </div>
          <div className="w-full bg-gray-100 h-2.5 rounded-full overflow-hidden mt-4">
            <div 
              className="bg-blue-600 h-full transition-all duration-1000 ease-out" 
              style={{ width: `${(stats.total_used_all_users / stats.system_storage_limit) * 100}%` }}
            />
          </div>
        </div>
      </div>

      {/* User Directory */}
      <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden max-w-7xl mx-auto">
        <div className="p-6 border-b border-gray-50 flex flex-col md:flex-row justify-between items-center gap-4">
          <h3 className="font-black text-gray-900 tracking-tight">User Directory</h3>
          <div className="relative w-full md:w-80">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
            <input 
              type="text" 
              placeholder="Search by name or email..." 
              className="w-full pl-12 pr-4 py-3 bg-gray-50 border-none rounded-2xl text-sm focus:ring-2 focus:ring-blue-500/20 outline-none transition-all"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="text-gray-400 text-[10px] uppercase tracking-widest font-black border-b border-gray-50">
                <th className="px-8 py-5">User Profile</th>
                <th className="px-8 py-5">Consumed</th>
                <th className="px-8 py-5">Quota</th>
                <th className="px-8 py-5 text-center">Status</th>
                <th className="px-8 py-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filteredUsers.map((user) => (
                <tr key={user.id} className="group hover:bg-gray-50 transition-colors">
                  <td className="px-8 py-5">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-blue-600 flex items-center justify-center text-white text-xs font-black shadow-lg shadow-blue-100">
                        {user.email.substring(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <p className="text-sm font-bold text-gray-900">{user.full_name || 'Anonymous'}</p>
                        <p className="text-[11px] text-gray-400 font-medium">{user.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-8 py-5 font-mono text-[11px] font-bold text-gray-600">
                    {storageService.formatBytes(user.used_storage)}
                  </td>
                  <td className="px-8 py-5">
                    {editingUser === user.id ? (
                      <div className="flex items-center gap-2">
                        <input 
                          autoFocus
                          type="number" 
                          className="w-24 p-1 border rounded text-xs"
                          value={newQuota}
                          onChange={(e) => setNewQuota(e.target.value)}
                        />
                        <button onClick={() => updateQuotaMutation.mutate({ userId: user.id, quota: newQuota })} className="text-green-600"><Check size={16}/></button>
                        <button onClick={() => setEditingUser(null)} className="text-red-400"><X size={16}/></button>
                      </div>
                    ) : (
                      <span className="text-xs text-gray-500 font-medium">{storageService.formatBytes(user.storage_quota)}</span>
                    )}
                  </td>
                  <td className="px-8 py-5 text-center">
                    <span className={`px-3 py-1 rounded-full text-[9px] font-black tracking-widest border ${
                      user.used_storage > user.storage_quota * 0.9 
                        ? 'bg-red-50 text-red-600 border-red-100' 
                        : 'bg-green-50 text-green-600 border-green-100'
                    }`}>
                      {user.used_storage > user.storage_quota * 0.9 ? 'OVERLOADED' : 'HEALTHY'}
                    </span>
                  </td>
                  <td className="px-8 py-5 text-right">
                    <button 
                      onClick={() => { setEditingUser(user.id); setNewQuota(user.storage_quota); }}
                      className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-all"
                    >
                      <Edit2 size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

const MetricCard = ({ icon, title, value, color }) => (
  <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100">
    <div className={`w-12 h-12 rounded-2xl bg-${color}-50 text-${color}-600 flex items-center justify-center mb-4`}>
      {React.cloneElement(icon, { size: 22 })}
    </div>
    <p className="text-gray-400 text-[10px] font-black uppercase tracking-widest">{title}</p>
    <p className="text-3xl font-black text-gray-900 mt-1 tracking-tight">{value}</p>
  </div>
);

export default AdminDashboard;