import React, { useState, useRef } from 'react';
import { X, Upload, File, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import storageService from '../services/storageService';
import axios from 'axios';

const UploadModal = ({ isOpen, onClose, onUploadComplete, folderId = null }) => {
  const [files, setFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState({});
  const [error, setError] = useState(null);
  const fileInputRef = useRef(null);

  if (!isOpen) return null;

  const handleFileChange = (e) => {
    const selectedFiles = Array.from(e.target.files);
    setFiles(prev => [...prev, ...selectedFiles]);
    setError(null);
  };

  const uploadFile = async (file) => {
    try {
      // Step 1: Initialize metadata in DB
      const initData = await storageService.initUpload(file, folderId);
      const { file_id, upload_url } = initData;

      // Step 2: Upload raw binary to Supabase Storage (S3-compatible)
      await axios.put(upload_url, file, {
        headers: { 'Content-Type': file.type },
        onUploadProgress: (progressEvent) => {
          const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          setProgress(prev => ({ ...prev, [file.name]: percent }));
        }
      });

      // Step 3: Mark as complete in our Backend
      await storageService.completeUpload(file_id);
      
      return true;
    } catch (err) {
      console.error(`Upload failed for ${file.name}:`, err);
      throw err;
    }
  };

  const handleStartUpload = async () => {
    setUploading(true);
    setError(null);

    try {
      // Process files in parallel
      await Promise.all(files.map(file => uploadFile(file)));
      
      // Success Cleanup
      setTimeout(() => {
        onUploadComplete();
        onClose();
        setFiles([]);
        setProgress({});
        setUploading(false);
      }, 1000);
    } catch (err) {
      setError("One or more files failed to upload. Please try again.");
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
      <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="p-6 border-b flex justify-between items-center">
          <h3 className="text-xl font-bold text-gray-900">Upload Files</h3>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full transition-colors">
            <X size={20} className="text-gray-500" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          {files.length === 0 ? (
            <div 
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-gray-200 rounded-2xl p-12 text-center hover:border-blue-400 hover:bg-blue-50/50 cursor-pointer transition-all group"
            >
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-blue-50 text-blue-600 mb-4 group-hover:scale-110 transition-transform">
                <Upload size={28} />
              </div>
              <p className="text-sm font-bold text-gray-700">Click to browse or drag and drop</p>
              <p className="text-xs text-gray-400 mt-1">Any file up to 2GB</p>
            </div>
          ) : (
            <div className="space-y-3 max-h-60 overflow-y-auto pr-2">
              {files.map((file, idx) => (
                <div key={idx} className="flex items-center gap-4 p-3 bg-gray-50 rounded-xl border border-gray-100">
                  <div className="p-2 bg-white rounded-lg shadow-sm">
                    <File size={20} className="text-blue-500" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-gray-900 truncate">{file.name}</p>
                    <p className="text-[10px] text-gray-500 uppercase font-black tracking-widest">
                      {storageService.formatBytes(file.size)}
                    </p>
                  </div>
                  {progress[file.name] === 100 ? (
                    <CheckCircle2 size={20} className="text-green-500" />
                  ) : uploading ? (
                    <span className="text-xs font-bold text-blue-600">{progress[file.name] || 0}%</span>
                  ) : (
                    <button 
                      onClick={() => setFiles(files.filter((_, i) => i !== idx))}
                      className="text-gray-400 hover:text-red-500"
                    >
                      <X size={18} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {error && (
            <div className="mt-4 p-3 bg-red-50 text-red-600 rounded-xl text-xs font-bold flex items-center gap-2">
              <AlertCircle size={14} /> {error}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="p-6 bg-gray-50 flex gap-3">
          <button 
            disabled={uploading}
            onClick={onClose}
            className="flex-1 py-3 px-4 rounded-xl font-bold text-gray-700 hover:bg-gray-200 transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button 
            disabled={uploading || files.length === 0}
            onClick={handleStartUpload}
            className="flex-[2] py-3 px-4 bg-blue-600 text-white rounded-xl font-bold hover:bg-blue-700 disabled:opacity-50 shadow-lg shadow-blue-200 flex items-center justify-center gap-2"
          >
            {uploading ? <Loader2 className="animate-spin" size={20} /> : "Start Upload"}
          </button>
        </div>

        <input 
          type="file" 
          ref={fileInputRef} 
          onChange={handleFileChange} 
          multiple 
          className="hidden" 
        />
      </div>
    </div>
  );
};

export default UploadModal;