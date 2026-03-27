import React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useDropzone } from 'react-dropzone';
import { 
  Folder, FileText, FileImage, FileVideo, FileCode, FileArchive,
  Star, Trash2, RefreshCw, Download, ExternalLink
} from 'lucide-react';
import axios from 'axios';
import storageService from '../services/storageService';
import toast from 'react-hot-toast';

// --- Improved Icon Helper ---
const getFileIcon = (mimeType) => {
  const lowerMime = mimeType?.toLowerCase() || '';
  if (lowerMime.includes('image')) return <FileImage className="text-pink-400" size={40} />;
  if (lowerMime.includes('video')) return <FileVideo className="text-purple-400" size={40} />;
  if (lowerMime.includes('code') || lowerMime.includes('javascript') || lowerMime.includes('json')) 
    return <FileCode className="text-yellow-500" size={40} />;
  if (lowerMime.includes('zip') || lowerMime.includes('rar') || lowerMime.includes('tar')) 
    return <FileArchive className="text-orange-400" size={40} />;
  return <FileText className="text-blue-400" size={40} />;
};

const FileGrid = ({ currentFolderId, onFolderClick, searchQuery, viewMode, refreshTrigger }) => {
  const queryClient = useQueryClient();

  // 1. Unified Content Fetching with /api prefix
  const { data, isLoading } = useQuery({
    queryKey: ['drive-content', currentFolderId, searchQuery, viewMode, refreshTrigger],
    queryFn: async () => {
      let endpoint = '/api/files/content';
      if (viewMode === 'trash') endpoint = '/api/files/trash';
      if (viewMode === 'starred') endpoint = '/api/files/starred';
      
      const response = await axios.get(endpoint, { 
        params: { parent_id: currentFolderId, q: searchQuery } 
      });
      return response.data;
    }
  });

  // 2. Action Mutations (Update Starred/Trash status)
  const updateMutation = useMutation({
    mutationFn: ({ id, type, updates }) => 
      axios.patch(`/api/${type}s/${id}`, updates),
    onSuccess: () => {
      queryClient.invalidateQueries(['drive-content']);
      toast.success("Updated successfully");
    }
  });

  // Permanent Delete
  const deletePermanentMutation = useMutation({
    mutationFn: (id) => axios.delete(`/api/files/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries(['drive-content']);
      toast.success("Deleted permanently");
    }
  });

  // Handle Download using Secure Signed URLs
  const handleDownload = async (fileId, fileName) => {
    try {
      const url = await storageService.getDownloadUrl(fileId);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', fileName);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      toast.error("Download failed or link expired");
    }
  };

  // 3. Drag and Drop Handling
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: (files) => {
      if (viewMode === 'trash') return toast.error("Restore items to edit them");
      toast.success(`Ready to upload ${files.length} files. Click "New > Upload" to start.`);
    },
    noClick: true 
  });

  if (isLoading) return <SkeletonGrid />;

  return (
    <div {...getRootProps()} className="flex-1 min-h-[500px] relative outline-none">
      <input {...getInputProps()} />
      
      {/* Drag Overlay UI */}
      {isDragActive && (
        <div className="absolute inset-0 bg-blue-600/10 border-2 border-dashed border-blue-500 z-[60] rounded-3xl flex items-center justify-center backdrop-blur-sm animate-in fade-in">
          <div className="bg-white p-6 rounded-2xl shadow-xl text-center">
            <Download size={40} className="mx-auto text-blue-500 mb-2 animate-bounce" />
            <p className="text-blue-600 font-bold">Release to upload</p>
          </div>
        </div>
      )}

      {/* Folders Section - Hidden in Starred/Trash unless relevant */}
      {data?.folders?.length > 0 && (
        <section className="mb-10">
          <h3 className="text-gray-400 text-[10px] font-black mb-4 uppercase tracking-widest px-1">Folders</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
            {data.folders.map(folder => (
              <div 
                key={folder.id}
                onClick={() => onFolderClick(folder.id, folder.name)}
                className="flex items-center p-4 bg-white border border-gray-100 rounded-2xl hover:border-blue-200 hover:shadow-md cursor-pointer transition-all group"
              >
                <Folder className="text-blue-500 fill-blue-50 mr-3 group-hover:fill-blue-100" size={22} />
                <span className="truncate text-sm font-bold text-gray-700">{folder.name}</span>
                {viewMode === 'trash' && (
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      updateMutation.mutate({ id: folder.id, type: 'folder', updates: { is_trashed: false }});
                    }}
                    className="ml-auto p-1 text-gray-400 hover:text-green-500"
                  >
                    <RefreshCw size={14} />
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Files Section */}
      <section>
        <h3 className="text-gray-400 text-[10px] font-black mb-4 uppercase tracking-widest px-1">Files</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-6">
          {data?.files?.map(file => (
            <div key={file.id} className="group relative bg-white border border-gray-100 rounded-2xl transition-all hover:shadow-lg overflow-hidden">
              <div className="aspect-square bg-gray-50 flex items-center justify-center relative border-b border-gray-50">
                {getFileIcon(file.mime_type)}
                
                {/* Actions Overlay */}
                <div className="absolute inset-0 bg-gray-900/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 z-10">
                  {viewMode === 'trash' ? (
                    <>
                      <button onClick={() => updateMutation.mutate({ id: file.id, type: 'file', updates: { is_trashed: false }})} className="p-2 bg-white rounded-full hover:scale-110"><RefreshCw size={16} /></button>
                      <button onClick={() => deletePermanentMutation.mutate(file.id)} className="p-2 bg-white text-red-500 rounded-full hover:scale-110"><Trash2 size={16} /></button>
                    </>
                  ) : (
                    <>
                      <button onClick={() => handleDownload(file.id, file.name)} className="p-2 bg-white rounded-full hover:scale-110"><Download size={16} /></button>
                      <button 
                        onClick={() => updateMutation.mutate({ id: file.id, type: 'file', updates: { is_starred: !file.is_starred }})} 
                        className={`p-2 bg-white rounded-full hover:scale-110 ${file.is_starred ? 'text-yellow-500' : ''}`}
                      >
                        <Star size={16} fill={file.is_starred ? "currentColor" : "none"} />
                      </button>
                      <button onClick={() => updateMutation.mutate({ id: file.id, type: 'file', updates: { is_trashed: true }})} className="p-2 bg-white text-gray-400 hover:text-red-500 rounded-full hover:scale-110"><Trash2 size={16} /></button>
                    </>
                  )}
                </div>
              </div>

              <div className="p-3">
                <p className="text-[12px] font-bold text-gray-700 truncate">{file.name}</p>
                <div className="flex justify-between items-center mt-1">
                  <p className="text-[10px] text-gray-400">{storageService.formatBytes(file.size)}</p>
                  {file.is_public && <ExternalLink size={10} className="text-green-500" />}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Empty State UI */}
      {(!data?.files?.length && !data?.folders?.length) && (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center mb-4">
            <FileText size={32} className="text-gray-200" />
          </div>
          <p className="text-gray-500 font-bold">Nothing found here</p>
          <p className="text-xs text-gray-400 mt-1">This folder is empty or no results matched your search</p>
        </div>
      )}
    </div>
  );
};

const SkeletonGrid = () => (
  <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-6">
    {[...Array(12)].map((_, i) => (
      <div key={i} className="animate-pulse">
        <div className="aspect-square bg-gray-100 rounded-2xl mb-2"></div>
        <div className="h-3 bg-gray-100 rounded-full w-3/4 mx-auto"></div>
      </div>
    ))}
  </div>
);

export default FileGrid;