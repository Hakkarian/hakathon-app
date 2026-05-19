import { Request, Response, NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import prisma from '../../config/database';
import { env } from '../../config/env';
import { NotFoundError, ValidationError, ForbiddenError } from '../../utils/errors';

interface FileUploadRequest extends Request {
  file?: Express.Multer.File;
}

export const uploadFile = async (
  req: FileUploadRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) throw new NotFoundError('User not found');

    const file = req.file;
    if (!file) throw new ValidationError('No file uploaded');

    const fileRecord = await prisma.file.create({
      data: {
        uploadedBy: req.user.id,
        filename: file.filename,
        originalName: file.originalname,
        mimeType: file.mimetype,
        size: file.size,
        path: file.path,
      },
    });

    res.status(201).json({ file: fileRecord });
  } catch (error) {
    next(error);
  }
};

export const getFile = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { fileId } = req.params;

    const file = await prisma.file.findUnique({ where: { id: fileId } });
    if (!file) throw new NotFoundError('File not found');

    // Increment download count
    await prisma.file.update({
      where: { id: fileId },
      data: { downloadCount: { increment: 1 } },
    });

    const filePath = path.resolve(env.UPLOAD_DIR, file.filename);
    if (!fs.existsSync(filePath)) throw new NotFoundError('File not found on disk');

    res.json({ file });
  } catch (error) {
    next(error);
  }
};