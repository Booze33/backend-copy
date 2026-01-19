import * as QRCode from 'qrcode';
import * as CryptoJS from 'crypto-js';
import crypto from 'node:crypto';
import { prisma } from '../db/prismaUtils.js';
import type { IGeneratePayload, IGenerateQRresults } from "../../types/qrcode/IQRCodeTypes.js"

const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'c4ca4238a0b923820dcc509a6f75849b';
const IV_LENGTH = 16;
const ALGORITHM = 'aes-256-cbc';

export const encryptPayload = (payload: IGeneratePayload): string => {
  try {
    const iv = crypto.randomBytes(IV_LENGTH);
    const key = Buffer.from(ENCRYPTION_KEY);
    const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
    
    let encrypted = cipher.update(JSON.stringify(payload), 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    return iv.toString('hex') + ':' + encrypted;
  } catch (error) {
    console.error('Encryption error:', error);
    throw new Error('Encryption failed');
  }
};

export const decryptPayload = (text: string): IGeneratePayload => {
  try {
    const [ivHex, encryptedHex] = text.split(':');
    if (!ivHex || !encryptedHex) {
      throw new Error('Invalid encrypted text format');
    }

    const iv = Buffer.from(ivHex, 'hex');
    const key = Buffer.from(ENCRYPTION_KEY);
    const encrypted = Buffer.from(encryptedHex, 'hex');
    
    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    let decrypted = decipher.update(encrypted, null, 'utf8');
    decrypted += decipher.final('utf8');
    
    return JSON.parse(decrypted);
  } catch (error) {
    console.error('Decryption error:', error);
    throw new Error('Decryption failed');
  }
};

// Generate QR Code
export const generateQRCode = async (student: IGeneratePayload): Promise<IGenerateQRresults> => {
  try {
    const payload: IGeneratePayload = {
      studentId: student.studentId,
      classId: student.classId,
    };

    const encryptedPayload = encryptPayload(payload);

    // Generate QR code from encrypted payload
    const qrCodeImage = await QRCode.toDataURL(encryptedPayload);

    return {
      qrcode: qrCodeImage,
      signature: encryptedPayload,
    };
  } catch (error) {
    console.error('QR code generation error:', error);
    throw new Error('Failed to generate QR code');
  }
};

// Validate QR Code
export const validateQRCode = async (encryptedPayload: string) => {
  try {
    const payload = decryptPayload(encryptedPayload);

    // Find student by ID
    const student = await prisma.student.findUnique({
      where: { id: payload.studentId },
    });

    if (!student) {
      throw new Error('Student not found');
    }

    // Verify email matches
    if (student.classId !== payload.classId) {
      throw new Error('Invalid QR code data');
    }

    return student;
  } catch (error) {
    console.error('QR code validation error:', error);
    throw error;
  }
};