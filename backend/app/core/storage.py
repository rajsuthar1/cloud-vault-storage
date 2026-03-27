import os
import uuid
import httpx
import logging
from typing import Optional, Dict, List
from dotenv import load_dotenv

load_dotenv()

# Setup logging for production monitoring
logger = logging.getLogger(__name__)

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY") 
BUCKET_NAME = os.getenv("SUPABASE_STORAGE_BUCKET", "drive-files")

class StorageService:
    def __init__(self):
        self.base_url = f"{SUPABASE_URL}/storage/v1"
        self.headers = {
            "Authorization": f"Bearer {SUPABASE_KEY}",
            "ApiKey": SUPABASE_KEY 
        }

    def generate_unique_path(self, user_id: str, original_name: str) -> str:
        """
        Creates a unique path: {user_id}/{uuid}_{filename}
        Prevents filename collisions in the cloud bucket.
        """
        unique_id = uuid.uuid4().hex
        # Clean filename to remove spaces or special chars if necessary
        clean_name = "".join(c for c in original_name if c.isalnum() or c in "._-").strip()
        return f"{user_id}/{unique_id}_{clean_name}"

    async def create_signed_upload_url(self, file_path: str) -> Optional[Dict]:
        """
        Step 1: Generate a signed URL for direct-to-storage upload (Spec 5.2).
        The React frontend uses this with a PUT request to bypass the FastAPI server.
        """
        url = f"{self.base_url}/object/upload/sign/{BUCKET_NAME}/{file_path}"
        
        async with httpx.AsyncClient(timeout=10.0) as client:
            try:
                response = await client.post(url, headers=self.headers)
                
                if response.status_code == 200:
                    data = response.json()
                    # Return the authenticated URL for the frontend and the path for the DB
                    return {
                        "upload_url": f"{SUPABASE_URL}/storage/v1{data['url']}",
                        "s3_key": file_path
                    }
                
                logger.error(f"Supabase Sign Error: {response.status_code} - {response.text}")
                return None
            except Exception as e:
                logger.exception(f"Exception during signed upload URL generation: {e}")
                return None

    async def get_download_url(self, file_path: str, expires_in: int = 3600) -> Optional[str]:
        """
        Step 2: Generate a temporary signed URL for file access (Security Spec 8).
        Used for downloading files and viewing previews (images/PDFs).
        """
        url = f"{self.base_url}/object/sign/{BUCKET_NAME}/{file_path}"
        
        async with httpx.AsyncClient(timeout=10.0) as client:
            try:
                response = await client.post(
                    url, 
                    json={"expiresIn": expires_in}, 
                    headers=self.headers
                )
                if response.status_code == 200:
                    data = response.json()
                    return f"{SUPABASE_URL}/storage/v1{data.get('signedURL')}"
                return None
            except Exception as e:
                logger.exception(f"Download URL Exception: {e}")
                return None

    async def delete_files(self, file_paths: List[str]) -> bool:
        """
        Permanent bulk deletion from storage (Spec 2.1).
        Used when emptying the Trash or deleting a folder containing multiple files.
        """
        if not file_paths:
            return True

        url = f"{self.base_url}/object/{BUCKET_NAME}"
        
        async with httpx.AsyncClient(timeout=10.0) as client:
            try:
                response = await client.request(
                    "DELETE", 
                    url, 
                    json={"prefixes": file_paths}, 
                    headers=self.headers
                )
                return response.status_code == 200
            except Exception as e:
                logger.error(f"Cloud Bulk Delete Exception: {e}")
                return False

    async def get_file_info(self, file_path: str) -> Optional[Dict]:
        """
        Verification Step: Fetches file size and metadata from Supabase 
        to verify an upload was successful before updating the local DB.
        """
        url = f"{self.base_url}/object/info/{BUCKET_NAME}/{file_path}"
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(url, headers=self.headers)
            return response.json() if response.status_code == 200 else None

# Singleton instance
storage_service = StorageService()