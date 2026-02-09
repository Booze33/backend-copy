import type { Context } from "hono";
import { v4 as uuidv4 } from "uuid";
import bwipjs from 'bwip-js';
import prisma from "../config/prisma.ts";
import { encryptPayload, decryptPayload } from "../utils/qrcode/qrCodeUtils.ts"

export const getStudentQRCode = async (c: Context) => {
  const studentId = c.req.param('studentId');
  const qrCode = await prisma.qRCode.findUnique({
    where: { studentId },
  });

  if (!qrCode) {
    return c.json({ error: 'QR code not found' }, 404);
  }

  return c.json({ qrCode: qrCode.code });
};

export const createQRCodeForStudent = async (c: Context) => {
  try {
    const { studentId } = await c.req.json();

    if (!studentId) {
      console.error("QR code generation error:", "Student ID is required");
      return c.json({ message: "Student ID is required" }, 400);
    }

    const student = await prisma.student.findUnique({
      where: { id: studentId },
      include: { qrCode: true }
    });

    if (!student) {
      return c.json({ message: "Student not found" }, 404);
    }

    if (student.qrCode) {
      return c.json({
        message: "QR code already exists for this student",
        qrCode: {
          id: student.qrCode.id,
          code: student.qrCode.code,
          url: student.qrCode.url, // Return the stored Aztec code image
          studentId: student.qrCode.studentId,
          validUntil: student.qrCode.validUntil
        },
      });
    }

    const code = `${studentId}-${uuidv4()}`;
    console.log('Student found at the database:', student);

    const qrData = { studentId, code, classId: student.classId };
    const encryptedPayload = encryptPayload(qrData);

    // Generate Aztec code using bwip-js
    const aztecCodeBuffer = await new Promise<Buffer>((resolve, reject) => {
      bwipjs.toBuffer({
        bcid: 'azteccode',         // Barcode type: Aztec Code
        text: encryptedPayload,    // Text to encode
        scale: 12,                  // High scaling factor for clarity
        height: 40,                // Add height constraint
        width: 40, 
        includetext: false,        // No human-readable text
        backgroundcolor: 'FFFFFF', // Background must be uppercase hex (RRGGBB)
        barcolor: '000000'        // Color of the barcode
      }, (err: string | Error | null, png: Buffer) => {
        if (err) {
          reject(typeof err === 'string' ? new Error(err) : err);
        } else {
          resolve(png);
        }
      });
      
    });

    // Convert buffer to base64 data URL
    const aztecCodeDataURL = `data:image/png;base64,${aztecCodeBuffer.toString('base64')}`;

    const validUntil = new Date();
    validUntil.setMonth(validUntil.getMonth() + 3);

    // Store the complete Aztec code data URL in the database
    const qrCode = await prisma.qRCode.create({
      data: {
        studentId,
        code,
        url: aztecCodeDataURL, // Store the complete Aztec code image data URL
        validUntil,
      },
    });

    if (!qrCode) {
      console.error("QR code generation failed for student ID:", studentId);
      return c.json({ message: "Failed to generate QR code" }, 500);
    }

    return c.json({
      message: "QR code generated successfully",
      qrCode: {
        id: qrCode.id,
        code: qrCode.code,
        url: qrCode.url, // Return the stored Aztec code image
        studentId: qrCode.studentId,
        validUntil: qrCode.validUntil
      },
    });
  } catch (error) {
    console.error("QR code generation error:", error);
    return c.json({ error: "Failed to generate QR code" }, 500);
  }
};

export const validateQRCode = async (encryptedPayload: string) => {
  try {
    const payload = decryptPayload(encryptedPayload);
    console.log('Decrypted payload:', payload);

    const student = await prisma.student.findUnique({
      where: { id: String(payload.studentId) },
    });
    

    if (!student) {
      throw new Error('Student not found');
    }

    // Verify class ID matches
    if (student.classId !== payload.classId) {
      throw new Error('Invalid QR code data');
    }

    return student;
  } catch (error) {
    console.error('QR code validation error:', error);
    throw error;
  }
};