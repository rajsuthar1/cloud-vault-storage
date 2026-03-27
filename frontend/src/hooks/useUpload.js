import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import toast from 'react-hot-toast';

export const useUpload = () => {
  const queryClient = useQueryClient();
  const [progress, setProgress] = useState(0);

  const uploadMutation = useMutation({
    mutationFn: async ({ file, folderId }) => {
      // Step 1: Request Presigned URL from FastAPI
      // Payload matches your Section 7 API Design
      const { data: uploadSession } = await axios.post('/files/init-upload', {
        name: file.name,
        size: file.size,
        mime_type: file.type,
        folder_id: folderId
      });

      const { upload_url, file_id } = uploadSession;

      // Step 2: Upload binary directly to Cloud Storage (S3/Supabase)
      // We use a clean axios instance to avoid our global interceptors (like Auth headers) 
      // which can sometimes interfere with S3 signed requests.
      await axios.put(upload_url, file, {
        headers: { 'Content-Type': file.type },
        onUploadProgress: (progressEvent) => {
          const percentCompleted = Math.round(
            (progressEvent.loaded * 100) / progressEvent.total
          );
          setProgress(percentCompleted);
        },
      });

      // Step 3: Notify Backend that upload is finished
      return axios.post('/files/complete-upload', { file_id });
    },
    onSuccess: () => {
      // Refresh the file list immediately
      queryClient.invalidateQueries(['drive-content']);
      // Refresh storage stats in sidebar
      queryClient.invalidateQueries(['user-stats']); 
      toast.success('Upload complete!');
      setProgress(0);
    },
    onError: (error) => {
      console.error('Upload failed:', error);
      toast.error(error.response?.data?.detail || 'Upload failed. Try a smaller file.');
      setProgress(0);
    },
  });

  return {
    mutate: uploadMutation.mutate,
    isLoading: uploadMutation.isPending,
    progress
  };
};