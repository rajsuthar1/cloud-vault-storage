import React, { useState } from 'react';
import { X, Copy, Globe, Lock, Check, Calendar, AlertCircle, Loader2 } from 'lucide-react';
import axios from 'axios';

const ShareModal = ({ item, onClose, onUpdate }) => {
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [shareData, setShareData] = useState({
    isPublic: item.is_public,
    token: item.share_token,
    expiresAt: item.link_expires_at
  });

  // Calculate the full URL dynamically based on the current domain
  const shareUrl = shareData.token 
    ? `${window.location.origin}/share/${shareData.token}` 
    : '';

  const handleToggleSharing = async () => {
    setLoading(true);
    try {
      if (!shareData.isPublic) {
        // Enable: Use the dedicated generation endpoint
        const res = await axios.post(`/api/share/${item.id}/generate`, { expires_days: 7 });
        setShareData({
          isPublic: true,
          token: res.data.token,
          expiresAt: res.data.expires_at
        });
      } else {
        // Disable: Use the revocation endpoint
        await axios.post(`/api/share/${item.id}/revoke`);
        setShareData({ isPublic: false, token: null, expiresAt: null });
      }
      onUpdate(); // Refresh the parent grid to show the "Public" indicator
    } catch (error) {
      alert("Failed to update sharing settings. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = () => {
    if (!shareUrl) return;
    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 bg-gray-900/60 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
      <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
          <h2 className="text-lg font-bold text-gray-800 truncate pr-4">Share "{item.name}"</h2>
          <button onClick={onClose} className="p-2 hover:bg-gray-200 rounded-full transition-colors text-gray-500">
            <X size={20} />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Status Card */}
          <div className={`flex items-center justify-between p-4 rounded-2xl border-2 transition-all ${
            shareData.isPublic ? 'border-blue-100 bg-blue-50/30' : 'border-gray-100 bg-gray-50'
          }`}>
            <div className="flex items-center space-x-4">
              <div className={`p-3 rounded-xl ${shareData.isPublic ? 'bg-blue-500 text-white' : 'bg-gray-200 text-gray-500'}`}>
                {shareData.isPublic ? <Globe size={24} /> : <Lock size={24} />}
              </div>
              <div>
                <p className="font-bold text-sm text-gray-900">{shareData.isPublic ? 'Public Link' : 'Private'}</p>
                <p className="text-xs text-gray-500">
                  {shareData.isPublic ? 'Anyone with the link can view' : 'Only you can access this file'}
                </p>
              </div>
            </div>
            
            <button 
              onClick={handleToggleSharing}
              disabled={loading}
              className={`relative px-4 py-2 rounded-xl text-xs font-bold transition-all active:scale-95 disabled:opacity-50 ${
                shareData.isPublic 
                ? 'bg-white text-red-500 border border-red-100 hover:bg-red-50' 
                : 'bg-blue-600 text-white hover:bg-blue-700 shadow-md shadow-blue-200'
              }`}
            >
              {loading ? <Loader2 size={16} className="animate-spin mx-auto" /> : (shareData.isPublic ? 'Stop Sharing' : 'Create Link')}
            </button>
          </div>

          {/* Share Settings & Link */}
          {shareData.isPublic && (
            <div className="space-y-4 animate-in slide-in-from-top-2 duration-300">
              {/* Link Input */}
              <div className="space-y-2">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider ml-1">Shareable Link</label>
                <div className="flex items-center space-x-2 bg-gray-50 border border-gray-200 p-1.5 rounded-xl focus-within:ring-2 focus-within:ring-blue-500/20 focus-within:border-blue-500 transition-all">
                  <input 
                    readOnly 
                    value={shareUrl}
                    className="flex-1 bg-transparent px-2 text-sm text-gray-600 outline-none"
                  />
                  <button 
                    onClick={copyToClipboard}
                    className="flex items-center space-x-2 bg-gray-900 text-white px-4 py-2 rounded-lg hover:bg-black transition-colors"
                  >
                    {copied ? <Check size={16} /> : <Copy size={16} />}
                    <span className="text-xs font-medium">{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>

              {/* Expiration Hint */}
              {shareData.expiresAt && (
                <div className="flex items-center space-x-2 px-1 text-amber-600 bg-amber-50 py-2 rounded-lg">
                  <Calendar size={14} className="ml-2" />
                  <p className="text-[11px] font-medium">
                    Link expires on {new Date(shareData.expiresAt).toLocaleDateString()}
                  </p>
                </div>
              )}
            </div>
          )}

          {!shareData.isPublic && (
            <div className="flex items-start space-x-2 px-1 py-2 text-gray-400">
              <AlertCircle size={14} className="mt-0.5 shrink-0" />
              <p className="text-[11px]">Enabling sharing creates a public URL. You can revoke this access at any time.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ShareModal;