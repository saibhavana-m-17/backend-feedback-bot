/**
 * File storage service for managing uploaded files on the local filesystem.
 */

import { mkdir, access, unlink } from 'node:fs/promises';
import path from 'node:path';

export interface FileStorageConfig {
  uploadDir: string;
}

export class FileStorageService {
  private uploadDir: string;

  constructor(config: FileStorageConfig) {
    this.uploadDir = config.uploadDir;
  }

  /**
   * Create the upload directory if it doesn't exist.
   */
  async ensureUploadDir(): Promise<void> {
    await mkdir(this.uploadDir, { recursive: true });
  }

  /**
   * Return the full path for a stored filename.
   */
  getFilePath(storedFilename: string): string {
    return path.join(this.uploadDir, storedFilename);
  }

  /**
   * Check whether a file exists in the upload directory.
   */
  async fileExists(storedFilename: string): Promise<boolean> {
    try {
      await access(this.getFilePath(storedFilename));
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Delete a file from the upload directory.
   */
  async deleteFile(storedFilename: string): Promise<void> {
    await unlink(this.getFilePath(storedFilename));
  }
}
