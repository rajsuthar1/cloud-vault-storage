import axios from 'axios';

/**
 * Storage Service handles all file-related metadata, 
 * upload initializations, and administrative telemetry.
 */
const storageService = {
  
  /**
   * Formats raw bytes into a human-readable string (e.g., 1.2 GB)
   */
  formatBytes: (bytes, decimals = 2) => {
    if (bytes === 0 || !bytes) return '0 Bytes';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    const index = Math.min(i, sizes.length - 1);
    return parseFloat((bytes / Math.pow(k, index)).toFixed(dm)) + ' ' + sizes[index];
  },

  /**
   * Fetches current user's storage usage and quota limits.
   * Updated to point to /api/auth/me to get the latest DB fields.
   */
  getUserQuota: async () => {
    // We call /api/auth/me because the user object contains storage_quota and used_storage
    const { data } = await axios.get('/api/auth/me');
    
    const used = data.used_storage || 0;
    const limit = data.storage_quota || 10737418240; // Default 10GB

    return {
      used,
      limit,
      used_formatted: storageService.formatBytes(used),
      limit_formatted: storageService.formatBytes(limit),
      percent: Math.min((used / limit) * 100, 100)
    };
  },

  /**
   * Step 1 & 3 of the Upload Process:
   * Metadata initialization and finalization.
   * All routes updated with the /api prefix.
   */
  initUpload: async (file, folderId) => {
    const { data } = await axios.post('/api/files/init-upload', {
      name: file.name,
      size: file.size,
      mime_type: file.type,
      folder_id: folderId,
    });
    return data;
  },

  completeUpload: async (fileId) => {
    const { data } = await axios.post('/api/files/complete-upload', {
      file_id: fileId 
    });
    return data;
  },

  /**
   * Generates a temporary secure link to view/download private files
   */
  getDownloadUrl: async (fileId) => {
    const { data } = await axios.get(`/api/files/${fileId}/download`);
    return data.download_url;
  },

  /**
   * Admin-only: Fetch total system-wide storage usage and user breakdown.
   */
  getSystemStats: async () => {
    try {
      const { data } = await axios.get('/api/admin/stats');
      return {
        ...data,
        total_used_formatted: storageService.formatBytes(data.total_used_all_users),
        system_limit_formatted: storageService.formatBytes(data.system_storage_limit),
      };
    } catch (error) {
      console.error("Admin telemetry access denied", error);
      throw error;
    }
  },

  /**
   * Manages folder creation
   */
  createFolder: async (name, parentId = null) => {
    const { data } = await axios.post('/api/folders', {
      name,
      parent_id: parentId
    });
    return data;
  }
};

export default storageService;