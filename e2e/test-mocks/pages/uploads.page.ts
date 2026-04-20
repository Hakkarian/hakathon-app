import { Page, Locator, expect, Download } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';

/**
 * Page Object for File Upload functionality
 */
export class UploadsPage {
  readonly page: Page;
  readonly fileInput: Locator;
  readonly filePreview: Locator;
  readonly dragDropZone: Locator;
  readonly uploadProgress: Locator;
  readonly imagePreview: Locator;
  readonly fileName: Locator;
  readonly fileSize: Locator;
  readonly removeFileButton: Locator;
  readonly messageFileAttachment: Locator;
  readonly messageImage: Locator;
  readonly downloadButton: Locator;
  readonly fileMessage: Locator;
  readonly cancelUploadButton: Locator;
  readonly thumbnail: Locator;
  readonly errorMessage: Locator;
  readonly maxSizeWarning: Locator;

  constructor(page: Page) {
    this.page = page;
    this.fileInput = page.locator('[data-testid="file-input"]').or(page.locator('input[type="file"]'));
    this.filePreview = page.locator('[data-testid="file-preview"]').or(page.locator('.file-preview'));
    this.dragDropZone = page.locator('[data-testid="drag-drop-zone"]').or(page.locator('.file-drop-zone'));
    this.uploadProgress = page.locator('[data-testid="upload-progress"]').or(page.locator('.upload-progress'));
    this.imagePreview = page.locator('[data-testid="image-preview"]').or(page.locator('.image-preview'));
    this.fileName = page.locator('[data-testid="file-name"]').or(page.locator('.file-name'));
    this.fileSize = page.locator('[data-testid="file-size"]').or(page.locator('.file-size'));
    this.removeFileButton = page.locator('[data-testid="remove-file"]').or(page.locator('button[aria-label*="remove" i]'));
    this.messageFileAttachment = page.locator('[data-testid="message-file"]').or(page.locator('.message-file'));
    this.messageImage = page.locator('[data-testid="message-image"]').or(page.locator('.message-image'));
    this.downloadButton = page.locator('[data-testid="download-file"]').or(page.locator('button:has-text("Download")'));
    this.fileMessage = page.locator('[data-testid="file-message"]').or(page.locator('.file-attachment'));
    this.cancelUploadButton = page.locator('[data-testid="cancel-upload"]').or(page.locator('button:has-text("Cancel")'));
    this.thumbnail = page.locator('[data-testid="file-thumbnail"]').or(page.locator('.file-thumbnail'));
    this.errorMessage = page.locator('[data-testid="upload-error"]').or(page.locator('.upload-error'));
    this.maxSizeWarning = page.locator('[data-testid="max-size-warning"]').or(page.locator('.max-size-warning'));
  }

  async uploadFile(filePath: string): Promise<void> {
    // Wait for file input to be ready
    await this.fileInput.waitFor({ state: 'attached' });
    await this.fileInput.setInputFiles(filePath);
  }

  async uploadImage(imagePath: string): Promise<void> {
    await this.uploadFile(imagePath);
  }

  async dragAndDropFile(filePath: string): Promise<void> {
    await this.dragDropZone.dragTo(this.page.locator('body'));
  }

  async removeFile(): Promise<void> {
    await this.removeFileButton.click();
  }

  async cancelUpload(): Promise<void> {
    await this.cancelUploadButton.click();
  }

  async uploadViaClipboard(filePath: string): Promise<void> {
    const buffer = fs.readFileSync(filePath);
    const file = new File([buffer], path.basename(filePath), { type: 'application/octet-stream' });

    await this.page.evaluate(async (fileData) => {
      const dt = new DataTransfer();
      const file = new File([new Uint8Array(fileData.buffer)], fileData.name, { type: fileData.type });
      dt.items.add(file);
      const event = new DragEvent('drop', { dataTransfer: dt });
      document.querySelector('[data-testid="drag-drop-zone"]')?.dispatchEvent(event);
    }, { buffer: Array.from(buffer), name: path.basename(filePath), type: 'application/octet-stream' });
  }

  async expectFilePreviewVisible(fileName: string): Promise<void> {
    const previewFileName = await this.fileName.textContent();
    expect(previewFileName).toContain(path.basename(fileName));
  }

  async expectImagePreviewVisible(): Promise<void> {
    await expect(this.imagePreview).toBeVisible();
  }

  async expectUploadProgressVisible(): Promise<void> {
    await expect(this.uploadProgress).toBeVisible();
  }

  async getUploadedFileCount(): Promise<number> {
    return await this.messageFileAttachment.count();
  }

  async downloadFile(fileName: string): Promise<Download> {
    const fileMessage = this.messageFileAttachment.filter({ hasText: fileName });
    await fileMessage.locator(this.downloadButton).click();

    const [download] = await Promise.all([
      this.page.waitForEvent('download'),
      fileMessage.locator(this.downloadButton).click(),
    ]);

    return download;
  }

  async downloadImage(): Promise<Download> {
    const [download] = await Promise.all([
      this.page.waitForEvent('download'),
      this.messageImage.first().click({ modifiers: ['Alt'] }),
    ]);
    return download;
  }

  async openImageLightbox(): Promise<void> {
    await this.messageImage.first().click();
    const lightbox = this.page.locator('[data-testid="image-lightbox"]').or(this.page.locator('.lightbox'));
    await expect(lightbox).toBeVisible();
  }

  async closeImageLightbox(): Promise<void> {
    await this.page.keyboard.press('Escape');
    const lightbox = this.page.locator('[data-testid="image-lightbox"]').or(this.page.locator('.lightbox'));
    await expect(lightbox).not.toBeVisible();
  }

  async expectFileAttachedToMessage(fileName: string): Promise<void> {
    await expect(this.messageFileAttachment.filter({ hasText: fileName })).toBeVisible();
  }

  async expectImageAttachedToMessage(): Promise<void> {
    await expect(this.messageImage.first()).toBeVisible();
  }

  async expectError(message: string): Promise<void> {
    await expect(this.errorMessage).toContainText(message);
  }

  async expectMaxSizeWarning(): Promise<void> {
    await expect(this.maxSizeWarning).toBeVisible();
  }

  async waitForUploadComplete(timeout = 30000): Promise<void> {
    await this.page.waitForFunction(() => {
      const progress = document.querySelector('[data-testid="upload-progress"]');
      if (!progress) return true; // No upload in progress
      const text = progress.textContent || '';
      return text.includes('100') || text.includes('Complete');
    }, { timeout });
  }

  async waitForUploadToDisappear(): Promise<void> {
    await expect(this.filePreview).not.toBeVisible();
  }

  async getFileSize(): Promise<string> {
    return await this.fileSize.textContent() || '';
  }

  async isPreviewVisible(): Promise<boolean> {
    return await this.filePreview.isVisible().catch(() => false);
  }
}

/**
 * Test file factory for creating test files
 */
export class FileFactory {
  static createTempImageFile(filename: string, sizeKB: number): string {
    const tempDir = path.join(process.cwd(), 'e2e', 'fixtures', 'temp');
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }

    const imagePath = path.join(tempDir, filename);

    // Create a minimal PNG file of specified size
    // PNG signature + IHDR chunk for 1x1 pixel, padded with dummy data
    const pngHeader = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, // PNG signature
      0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52, // IHDR chunk
      0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, // 1x1 pixel
      0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53,
      0xde, // IDAT chunk header
    ]);

    // Pad with content to reach desired size
    const contentSize = sizeKB * 1024 - pngHeader.length - 12; // -12 for IEND
    const content = Buffer.alloc(contentSize, 0x00);
    const iend = Buffer.from([0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82]);

    fs.writeFileSync(imagePath, Buffer.concat([pngHeader, content, iend]));
    return imagePath;
  }

  static createTempTextFile(filename: string, content: string): string {
    const tempDir = path.join(process.cwd(), 'e2e', 'fixtures', 'temp');
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }
    const filePath = path.join(tempDir, filename);
    fs.writeFileSync(filePath, content);
    return filePath;
  }

  static cleanupTempFiles(): void {
    const tempDir = path.join(process.cwd(), 'e2e', 'fixtures', 'temp');
    if (fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, { recursive: true });
    }
  }
}
