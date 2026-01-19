import type { Context } from "hono";
import prisma from "../config/prisma.ts";
import type { SignInUserData } from "../types/auth/authTypes.ts";
import nodemailer from 'nodemailer';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import crypto from 'crypto';
import { AttendanceCalculator } from "../utils/attendanceCalculator.ts";

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: parseInt(process.env.SMTP_PORT || '587'),
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS
  }
});

export const getAllParents = async (c: Context) => {
  try {
    const parents = await prisma.parent.findMany({
      include: {
        students: {
          include: {
            attendances: {
              orderBy: { checkInTime: 'desc' },
              take: 5
            },
            class: true
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    });

    return c.json({
      message: "Parents retrieved successfully",
      count: parents.length,
      parents
    }, 200);
  } catch (error) {
    console.error("Get all parents error:", error);
    return c.json({
      error: "Failed to retrieve parents. Please try again later."
    }, 500);
  }
};

export const getParentById = async (c: Context) => {
  try {
    const parentId = c.req.param('id');

    if (!parentId) {
      return c.json({
        error: "Parent ID is required"
      }, 400);
    }

    const parent = await prisma.parent.findUnique({
      where: { id: parentId },
      include: {
        students: {
          include: {
            attendances: {
              orderBy: { checkInTime: 'desc' },
              take: 10
            },
            class: true,
            qrCode: true
          }
        },
        smsNotifications: {
          orderBy: { createdAt: 'desc' },
          take: 20
        }
      }
    });

    if (!parent) {
      return c.json({
        error: "Parent not found"
      }, 404);
    }

    return c.json({
      message: "Parent retrieved successfully",
      parent
    }, 200);
  } catch (error) {
    console.error("Get parent by ID error:", error);
    return c.json({
      error: "Failed to retrieve parent. Please try again later."
    }, 500);
  }
};

export const createParent = async (c: Context) => {
  try {
    type CreateParentBody = {
      name: string;
      phone: string;
      email: string;
      address: string;
      password?: string;
      picture?: string | null;
    };

    const { name, phone, email, address, picture, password } = 
      (await c.req.json()) as CreateParentBody;

    if (!name || !phone || !email || !address) {
      return c.json({
        error: "Name, phone, email, and address are required"
      }, 400);
    }

    // Check for duplicates (your existing code)
    const emailExists = await prisma.parent.findUnique({ where: { email } });
    if (emailExists) {
      return c.json({
        error: "Duplicate entry: The email provided is already associated with another parent.",
        field: "email"
      }, 400);
    }

    const phoneExists = await prisma.parent.findUnique({ where: { phone } });
    if (phoneExists) {
      return c.json({
        error: "Duplicate entry: The phone number provided is already associated with another parent.",
        field: "phone"
      }, 400);
    }

    const finalPassword = password || Math.random().toString(36).slice(-8);
    const passwordHash = await bcrypt.hash(finalPassword, 10);

    // Create parent in database (your existing code)
    const parent = await prisma.parent.create({
      data: {
        name,
        phone,
        email,
        address,
        picture,
        password: passwordHash
      }
    });

    // Send email (your existing code)
    const appName = process.env.APP_NAME || 'Our Application';
    const frontendUrl = process.env.FRONTEND_URL || '#';

    await transporter.sendMail({
      from: process.env.SMTP_USER || '"Account Security" <noreply@gmail.com>',
      to: email,
      subject: `${appName}: Your New Account Login Details`,
      html: `
        <h1>Welcome to ${appName}!</h1>
        <p>Dear ${name},</p>
        <p>Your account has been created successfully. Here are your login details:</p>
        <p><strong>Email:</strong> ${email}</p>
        <p><strong>Password:</strong> ${finalPassword}</p>
        <p>You can log in by clicking the link below:</p>
        <a href="${frontendUrl}" style="display:inline-block;padding:10px 20px;background:#007bff;color:white;text-decoration:none;border-radius:5px;">Login to Your Account</a>
        <p>If you did not expect this email, please contact our support team immediately.</p>
      `
    });

    return c.json({
      message: "Parent created successfully",
      parent
    }, 201);

  } catch (error) {
    console.error("Create parent error:", error);
    return c.json({
      error: "Failed to create parent. Please try again later."
    }, 500);
  }
};

export const logInParent = async (c: Context) => {
  try {
    const { email, password }: SignInUserData = await c.req.json();

    if (!email || !password) {
      return c.json({ error: 'Email and password are required'}, 400);
    }

    const parent = await prisma.parent.findUnique({
      where: { email },
      include: {
        students: {
          select: { id: true }
        }
      }
    });

    if (!parent || !parent.password) {
      return c.json({ error: 'Invalid credentials.'}, 400);
    }

    const isMatch = await bcrypt.compare(password, parent.password);

    if (!isMatch) {
      return c.json({ error: 'Invalid credentials. Password is incorrect.'}, 400);
    }

    const token = jwt.sign(
      { parentId: parent.id },
      process.env.JWT_SECRET || 'fallback_secret',
      { expiresIn: '7h' }
    );

    console.log(`Parent logged in: ${parent.id} - ${token}`);

    return c.json({
      message: 'Login successful',
      token,
      parent: {
        id: parent.id,
        name: parent.name,
        email: parent.email,
        picture: parent.picture,
      }
    }, 200);
  } catch (error) {
    console.error('Login error:', error);
    return c.json({ error: 'Login failed. Please try again later.'}, 500);
  }
}

export const updateParent = async (c: Context) => {
  try {
    const parentId = c.req.param('id');
    type UpdateParentBody = Partial<{
      name: string;
      phone: string;
      email: string;
    }>;
    const { name, phone, email } = (await c.req.json()) as UpdateParentBody;

    if (!parentId) {
      return c.json({
        error: "Parent ID is required"
      }, 400);
    }

    // Check if parent exists
    const existingParent = await prisma.parent.findUnique({
      where: { id: parentId }
    });

    if (!existingParent) {
      return c.json({
        error: "Parent not found"
      }, 404);
    }

    // Check if the updated email or phone is already used by another parent
    if (email || phone) {
      const duplicateCheck = await prisma.parent.findFirst({
        where: {
          OR: [
            email ? { email } : {},
            phone ? { phone } : {}
          ],
          NOT: {
            id: parentId
          }
        }
      });

      if (duplicateCheck) {
        return c.json({
          error: "Another parent with this email or phone number already exists"
        }, 400);
      }
    }

    const updatedParent = await prisma.parent.update({
      where: { id: parentId },
      data: {
        ...(name && { name }),
        ...(phone && { phone }),
        ...(email && { email })
      }
    });

    return c.json({
      message: "Parent updated successfully",
      parent: updatedParent
    }, 200);
  } catch (error) {
    console.error("Update parent error:", error);
    return c.json({
      error: "Failed to update parent. Please try again later."
    }, 500);
  }
};

export const deleteParent = async (c: Context) => {
  try {
    const parentId = c.req.param('id');

    if (!parentId) {
      return c.json({
        error: "Parent ID is required"
      }, 400);
    }

    // Check if parent exists and get related data
    const existingParent = await prisma.parent.findUnique({
      where: { id: parentId },
      include: {
        students: true,
        smsNotifications: true
      }
    });

    if (!existingParent) {
      return c.json({
        error: "Parent not found"
      }, 404);
    }

    // Find or create a default parent for the students
    const defaultParent = await prisma.parent.upsert({
      where: { email: 'default@parent.com' },
      update: {},
      create: {
        name: 'Default Parent',
        email: 'default@parent.com',
        phone: '0000000000',
        address: 'Not specified',
        picture: null
      }
    });

    // Use a transaction to ensure all operations are atomic
    await prisma.$transaction([
      // Update all students to point to the default parent
      prisma.student.updateMany({
        where: { parentId },
        data: { 
          parentId: defaultParent.id,
          // Add a note about the original parent
          address: { set: `[Orphaned from parent ${existingParent.name}] ${existingParent.address}` }
        }
      }),
      
      // Delete all related SMS notifications
      prisma.sMSNotification.deleteMany({
        where: { parentId }
      }),
      
      // Finally, delete the parent
      prisma.parent.delete({
        where: { id: parentId }
      })
    ]);

    return c.json({
      message: "Parent and all associated records deleted successfully. Students have been reassigned to a default parent."
    }, 200);
  } catch (error) {
    console.error("Delete parent error:", error);
    return c.json({
      error: "Failed to delete parent. Please try again later."
    }, 500);
  }
};

export const getParentStudents = async (c: Context) => {
  try {
    const parentId = c.req.param('id');

    if (!parentId) {
      return c.json({
        error: "Parent ID is required"
      }, 400);
    }

    const parent = await prisma.parent.findUnique({
      where: { id: parentId },
      include: {
        students: true
      }
    });

    if (!parent) {
      return c.json({
        error: "Parent not found"
      }, 404);
    }

    return c.json({
      message: "Parent students retrieved successfully",
      count: parent.students.length,
      students: parent.students
    }, 200);
  } catch (error) {
    console.error("Get parent students error:", error);
    return c.json({
      error: "Failed to retrieve parent students. Please try again later."
    }, 500);
  }
};

export const patchParent = async (c: Context) => {
  try {
    const parentId = c.req.param('id');
    const body = (await c.req.json()) as Record<string, unknown>;

    if (!parentId) {
      return c.json({
        error: "Parent ID is required"
      }, 400);
    }

    // Check if parent exists
    const existingParent = await prisma.parent.findUnique({
      where: { id: parentId },
      include: { students: true }
    });

    if (!existingParent) {
      return c.json({
        error: "Parent not found"
      }, 404);
    }

    // Extract student IDs if provided (handle both studentIds and studentIds[] formats)
    const studentIds = (body as any).studentIds ?? (body as any)['studentIds[]'];

    // Create a clean copy of parent data without student IDs
    const { 'studentIds[]': _, ...cleanBody } = body as Record<string, unknown> & { 'studentIds[]'?: unknown };
    const { studentIds: __, ...parentData } = cleanBody as Record<string, unknown> & { studentIds?: unknown };

    // ✅ Remove unsupported fields before update
    const { b2FileId, b2FileName, ...safeParentData } = parentData as Record<string, unknown>;

    // Update the parent data (excluding student relationships)
    const updatedParent = await prisma.parent.update({
      where: { id: parentId },
      data: safeParentData,
      include: {
        students: true
      }
    });

    // Handle student relationships if studentIds are provided
    if (studentIds) {
      try {
        const studentIdsArray = Array.isArray(studentIds) ? studentIds : [studentIds];

        // Filter out any empty or invalid IDs
        const validStudentIds = (studentIdsArray as unknown[])
          .map(id => (id != null ? String(id) : ''))
          .filter(id => id.trim() !== '');

        if (validStudentIds.length > 0) {
          const currentStudentIds = existingParent.students.map((s: { id: string }) => s.id);

          const studentIdsToAdd = (validStudentIds as string[]).filter((id: string) => !currentStudentIds.includes(id));

          // Add new student relationships
          for (const studentId of studentIdsToAdd) {
            await prisma.student.update({
              where: { id: studentId },
              data: {
                parent: {
                  connect: { id: parentId }
                }
              }
            });
          }

          const parentWithStudents = await prisma.parent.findUnique({
            where: { id: parentId },
            include: { students: true }
          });

          return c.json({
            message: "Parent and student relationships updated successfully",
            parent: parentWithStudents
          }, 200);
        }
      } catch (error) {
        console.error("Error updating student relationships:", error);
      }
    }

    return c.json({
      message: "Parent updated successfully",
      parent: updatedParent
    }, 200);
  } catch (error) {
    console.error("Patch parent error:", error);
    return c.json({
      error: "Failed to partially update parent. Please try again later."
    }, 500);
  }
};

export const linkStudentToParent = async (c: Context) => {
  try {
    const parentId = c.req.param('id');
    type LinkBody = { studentId: string };
    const { studentId } = (await c.req.json()) as LinkBody;

    if (!parentId || !studentId) {
      return c.json({
        error: "Parent ID and Student ID are required"
      }, 400);
    }

    // Check if parent exists
    const parent = await prisma.parent.findUnique({
      where: { id: parentId }
    });

    if (!parent) {
      return c.json({
        error: "Parent not found"
      }, 404);
    }

    // Check if student exists
    const student = await prisma.student.findUnique({
      where: { id: studentId }
    });

    if (!student) {
      return c.json({
        error: "Student not found"
      }, 404);
    }

    // Link student to parent
    const updatedParent = await prisma.parent.update({
      where: { id: parentId },
      data: {
        students: {
          connect: { id: studentId }
        }
      },
      include: {
        students: true
      }
    });

    return c.json({
      message: "Student linked to parent successfully",
      parent: updatedParent
    }, 200);
  } catch (error) {
    console.error("Link student to parent error:", error);
    return c.json({
      error: "Failed to link student to parent. Please try again later."
    }, 500);
  }
};

export const unlinkStudentFromParent = async (c: Context) => {
  try {
    const parentId = c.req.param('id');
    const studentId = c.req.param('studentId');

    if (!parentId || !studentId) {
      return c.json({
        error: "Parent ID and Student ID are required"
      }, 400);
    }

    // Check if parent exists
    const parent = await prisma.parent.findUnique({
      where: { id: parentId },
      include: {
        students: true
      }
    });

    if (!parent) {
      return c.json({
        error: "Parent not found"
      }, 404);
    }

    // Check if student is linked to parent
    const isStudentLinked = parent.students.some((student: { id: string }) => student.id === studentId);

    if (!isStudentLinked) {
      return c.json({
        error: "Student is not linked to this parent"
      }, 400);
    }

    // Unlink student from parent
    const updatedParent = await prisma.parent.update({
      where: { id: parentId },
      data: {
        students: {
          disconnect: { id: studentId }
        }
      },
      include: {
        students: true
      }
    });

    return c.json({
      message: "Student unlinked from parent successfully",
      parent: updatedParent
    }, 200);
  } catch (error) {
    console.error("Unlink student from parent error:", error);
    return c.json({
      error: "Failed to unlink student from parent. Please try again later."
    }, 500);
  }
};

export const getCurrentParent = async (c: Context) => {
  const user = c.get('parent');
  console.log(user)
  return c.json({ user }, 200);
}

export const forgotParentPassword = async (c: Context) => {
  try {
    const { email }: { email: string } = await c.req.json();

    if (!email) {
      return c.json({ 
        message: 'Email is required' 
      }, 400);
    }

    const parent = await prisma.parent.findUnique({
      where: { email }
    });

    if (!parent) {
      return c.json({ 
        message: 'No parent account found with that email' 
      }, 400);
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetTokenExpiry = new Date(Date.now() + 10800000); // 3 hours

    await prisma.parent.update({
      where: { id: parent.id },
      data: {
        resetToken,
        resetTokenExpiry
      }
    });

    const resetLink = `${process.env.FRONTEND_URL}/forgot_password/${resetToken}`;
    const appName = process.env.APP_NAME || 'Our Application';
    
    await transporter.sendMail({
      from: process.env.SMTP_USER || '"Account Security" <noreply@gmail.com>',
      to: email,
      subject: `${appName}: Secure Password Reset Request`,
      html: `
        <!DOCTYPE html>
        <html lang="en">
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Password Reset Request</title>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; }
            .header { background-color: #f8f9fa; padding: 20px; border-bottom: 1px solid #e9ecef; }
            .content { padding: 20px; }
            .button { display: inline-block; background-color: #007bff; color: white; text-decoration: none; padding: 10px 20px; border-radius: 4px; margin: 15px 0; }
            .footer { font-size: 12px; color: #6c757d; border-top: 1px solid #e9ecef; padding-top: 15px; margin-top: 20px; }
          </style>
        </head>
        <body>
          <div class="header">
            <h2>${appName} - Password Reset</h2>
          </div>
          <div class="content">
            <p>Dear ${parent.name || 'Valued User'},</p>
            
            <p>We received a request to reset your password for your account. For your security, this link will expire in 1 hour.</p>
            
            <p>To reset your password, please copy the token below:</p>
          
            
            <p>If the button doesn't work, copy and paste the following URL into your browser:</p>
            <p style="word-break: break-all; font-size: 12px;">${resetToken}</p>
            
            <p><strong>Important:</strong> If you did not request this password reset, please disregard this email and ensure you can still log in to your account. If you have concerns about your account security, please contact our support team immediately.</p>
          </div>
          <div class="footer">
            <p>This is an automated message. Please do not reply to this email.</p>
            <p>&copy; ${new Date().getFullYear()} ${appName}. All rights reserved.</p>
          </div>
        </body>
        </html>
      `
    });

    return c.json({ 
      message: 'Email verified. Toke sent'
    }, 200);

  } catch (error) {
    console.error('Parent forgot password error:', error);
    return c.json({ 
      message: 'Error processing password reset request' 
    }, 500);
  }
};

export const resetParentPassword = async (c: Context) => {
  try {
    const { token, password } = await c.req.json();

    if (!token || !password) {
      return c.json({ 
        message: 'Token and new password are required' 
      }, 400);
    }

    if (password.length < 6) {
      return c.json({ 
        message: 'Password must be at least 6 characters long' 
      }, 400);
    }

    const parent = await prisma.parent.findFirst({
      where: {
        resetToken: token,
        resetTokenExpiry: { gt: new Date() }
      }
    });

    if (!parent) {
      return c.json({ 
        message: 'Invalid or expired reset token' 
      }, 400);
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    await prisma.parent.update({
      where: { id: parent.id },
      data: {
        password: hashedPassword,
        resetToken: null,
        resetTokenExpiry: null
      }
    });

    const appName = process.env.APP_NAME || 'Our Application';
    
    await transporter.sendMail({
      from: process.env.SMTP_USER || '"Account Security" <noreply@gmail.com>',
      to: parent.email,
      subject: `${appName}: Password Successfully Reset - Parent Account`,
      html: `
        <!DOCTYPE html>
        <html lang="en">
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Password Reset Confirmation</title>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; }
            .header { background-color: #0c4a6e; padding: 20px; border-bottom: 1px solid #e9ecef; }
            .header h2 { color: white; margin: 0; }
            .content { padding: 20px; }
            .alert { background-color: #d4edda; border: 1px solid #c3e6cb; padding: 12px; border-radius: 6px; color: #155724; margin: 15px 0; }
            .warning { background-color: #f8d7da; border: 1px solid #f5c6cb; padding: 12px; border-radius: 6px; color: #721c24; margin: 15px 0; }
            .footer { font-size: 12px; color: #6c757d; border-top: 1px solid #e9ecef; padding-top: 15px; margin-top: 20px; }
            .info-box { background-color: #f8f9fa; padding: 15px; border-radius: 6px; margin: 15px 0; }
          </style>
        </head>
        <body>
          <div class="header">
            <h2>${appName} - Parent Account Security Notification</h2>
          </div>
          <div class="content">
            <p>Dear ${parent.name || 'Valued Parent'},</p>
            
            <div class="alert">
              <p><strong>✓ Your password has been successfully reset.</strong></p>
            </div>
            
            <p>This message confirms that your password for your ${appName} parent account has been changed. You can now log in using your new password to:</p>
            
            <div class="info-box">
              <ul>
                <li>Monitor your children's attendance records</li>
                <li>Receive real-time attendance notifications</li>
                <li>Access detailed attendance reports and analytics</li>
                <li>Update your notification preferences</li>
              </ul>
            </div>
            
            <p><strong>Security Details:</strong></p>
            <ul>
              <li>Password changed on: ${new Date().toLocaleString()}</li>
              <li>IP Address: ${c.req.header('x-forwarded-for') || c.req.header('x-real-ip') || 'unknown'}</li>
            </ul>
            
            <div class="warning">
              <p><strong>⚠️ If you did not initiate this password change</strong>, please contact our support team immediately as your account may have been compromised.</p>
            </div>
            
            <p><strong>For enhanced security, we recommend:</strong></p>
            <ul>
              <li>Using a unique password that you don't use for other services</li>
              <li>Keeping your contact information up to date</li>
              <li>Logging out of shared devices after use</li>
              <li>Regularly checking your account for any unusual activity</li>
            </ul>
            
            <p>Thank you for helping us keep your children's information secure.</p>
          </div>
          <div class="footer">
            <p>This is an automated message. Please do not reply to this email.</p>
            <p>If you need assistance, please contact our support team.</p>
            <p>&copy; ${new Date().getFullYear()} ${appName}. All rights reserved.</p>
          </div>
        </body>
        </html>
      `
    });

    return c.json({ 
      message: 'Password reset successful. You can now log in with your new password.' 
    }, 200);

  } catch (error) {
    console.error('Parent reset password error:', error);
    return c.json({ 
      message: 'Error resetting password' 
    }, 500);
  }
};

export const validateParentResetToken = async (c: Context) => {
  try {
    const token = c.req.param('token');

    if (!token) {
      return c.json({ 
        message: 'Reset token is required' 
      }, 400);
    }

    const parent = await prisma.parent.findFirst({
      where: {
        resetToken: token,
        resetTokenExpiry: { gt: new Date() }
      },
      select: {
        id: true,
        email: true,
        name: true
      }
    });

    if (!parent) {
      return c.json({ 
        message: 'Invalid or expired reset token',
        valid: false 
      }, 400);
    }

    return c.json({ 
      message: 'Valid reset token',
      valid: true,
      parent: {
        email: parent.email,
        name: parent.name
      }
    }, 200);

  } catch (error) {
    console.error('Validate parent reset token error:', error);
    return c.json({ 
      message: 'Error validating reset token',
      valid: false 
    }, 500);
  }
};

export const getParentDashboard = async (c: Context) => {
  try {
    const parentId = c.req.param('id');

    const parent = await prisma.parent.findUnique({
      where: { id: parentId },
      include: {
        students: {
          include: {
            class: true,
            school: true,
            attendances: {
              where: {
                createdAt: {
                  gte: new Date(new Date().setHours(0, 0, 0, 0))
                }
              },
              orderBy: { checkInTime: 'desc' },
              take: 1
            }
          }
        }
      }
    });

    if (!parent) {
      return c.json({ message: 'Parent not found' }, 404);
    }

    const childrenWithAttendance = await Promise.all(
      parent.students.map(async (student) => {
        const attendanceData = await AttendanceCalculator.getStudentAttendanceRate(student.id);

        const todayAttendance = student.attendances[0];
        const isPresent = todayAttendance && (todayAttendance.status === 'present' || todayAttendance.status === 'late');
        const isLate = todayAttendance?.status === 'late';

        return {
          student: {
            id: student.id,
            name: student.name,
            picture: student.picture,
            class: student.class,
            school: student.school
          },
          today: {
            isPresent: !!isPresent,
            isLate: !!isLate,
            checkInTime: todayAttendance?.checkInTime,
            checkOutTime: todayAttendance?.checkOutTime
          },
          attendanceRate: Math.round(attendanceData.attendanceRate),
          termInfo: attendanceData.termInfo
        };
      })
    );

    const totalChildren = parent.students.length;
    const presentToday = childrenWithAttendance.filter(c => c.today.isPresent).length;
    const lateToday = childrenWithAttendance.filter(c => c.today.isLate).length;
    const absentToday = totalChildren - presentToday;

    const averageAttendanceRate = totalChildren > 0
      ? Math.round(childrenWithAttendance.reduce((sum, c) => sum + c.attendanceRate, 0) / totalChildren)
      : 0;

    return c.json({
      message: 'Parent dashboard data retrieved successfully',
      parent: {
        id: parent.id,
        name: parent.name,
        email: parent.email,
        picture: parent.picture,
      },
      children: childrenWithAttendance,
      summary: {
        totalChildren,
        presentToday,
        lateToday,
        absentToday,
        averageAttendanceRate
      }
    });
  } catch (error) {
    console.error('Dashboard error:', error);
    return c.json({ message: 'Internal server error' }, 500);
  }
}

export const getChildAttendanceReport = async (c: Context) => {
  try {
    const parentId = c.req.param('id');
    const studentId = c.req.param('studentId');

    const student = await prisma.student.findFirst({
      where: { 
        id: studentId,
        parentId: parentId
      },
      include: {
        class: true,
        school: true,
        attendances: {
          orderBy: { createdAt: 'desc' },
          take: 30
        }
      }
    });

    if (!student) {
      return c.json({ message: 'Student not found' }, 404);
    }

    const currentYear = new Date().getFullYear();
    const currentMonth = new Date().getMonth() + 1;

    const metrics = await AttendanceCalculator.getStudentAttendanceRate(
      studentId,
      currentYear,
    );

    const patterns = student.attendances.map(attendance => ({
      date: attendance.createdAt.toISOString().split('T')[0],
      isPresent: attendance.status === 'present' || attendance.status === 'late',
      isLate: attendance.status === 'late',
      checkInTime: attendance.checkInTime?.toTimeString(),
      checkOutTime: attendance.checkOutTime?.toTimeString(),
      duration: attendance.duration
    }));

    return c.json({
      student: {
        id: student.id,
        name: student.name,
        picture: student.picture,
        class: student.class,
        school: student.school
      },
      metrics: {
        overall: {
          attendanceRate: metrics.attendanceRate,
          presentDays: metrics.presentDays,
          lateDays: metrics.lateDays,
          absentDays: metrics.absentDays
        }
      },
      patterns
    });
  } catch (error) {
    console.error('Report error:', error);
    return c.json({ message: 'Internal server error' }, 500);
  }
}

export const getNotificationPreferences = async (c: Context) => {
  try {
    const parentId = c.req.param('id');

    const parent = await prisma.parent.findUnique({
      where: { id: parentId },
      select: {
        enableCheckInNotifications: true,
        enableCheckOutNotifications: true,
        enableLateArrivalAlerts: true,
        enableAbsenceAlerts: true,
        deviceToken: true
      }
    });

    if (!parent) {
      return c.json({ message: 'Parent not found' }, 404);
    }

    return c.json({
      preferences: {
        enableCheckInNotifications: parent.enableCheckInNotifications,
        enableCheckOutNotifications: parent.enableCheckOutNotifications,
        enableLateArrivalAlerts: parent.enableLateArrivalAlerts,
        enableAbsenceAlerts: parent.enableAbsenceAlerts,
        deviceToken: parent.deviceToken
      }
    });
  } catch (error) {
    console.error('Fetch preferences error:', error);
    return c.json({ message: 'Internal server error' }, 500);
  }
}

export const updateNotificationPreferences = async (c: Context) => {
  try {
    const parentId = c.req.param('id');
    const preferences = await c.req.json();

    await prisma.parent.update({
      where: { id: parentId },
      data: {
        enableCheckInNotifications: preferences.enableCheckInNotifications,
        enableCheckOutNotifications: preferences.enableCheckOutNotifications,
        enableLateArrivalAlerts: preferences.enableLateArrivalAlerts,
        enableAbsenceAlerts: preferences.enableAbsenceAlerts,
        deviceToken: preferences.deviceToken
      }
    });

    return c.json({ message: 'Preferences updated successfully' });
  } catch (error) {
    console.error('Update preferences error:', error);
    return c.json({ message: 'Internal server error' }, 500);
  } 
}

export const getNotificationAlerts = async (c: Context) => {
  try {
    const parentId = c.req.param('id');

    const notifications = await prisma.notification.findMany({
      where: { parentId },
      orderBy: { sentAt: 'desc' },
      take: 50
    });

    return c.json({
      alerts: notifications.map(notif => ({
        id: notif.id,
        title: notif.title,
        message: notif.message,
        data: notif.data ? JSON.parse(notif.data) : {},
        read: notif.read,
        timestamp: notif.sentAt,
        sentAt: notif.sentAt
      }))
    });
  } catch (error) {
    console.error('Get alerts error:', error);
    return c.json({ message: 'Internal server error' }, 500);
  }
}

export const jwtMiddleware = async (c: Context, next) => {
  try {
    const JWT_SECRET = process.env.JWT_SECRET || 'your-super-secret-key';
    const authHeader = c.req.header('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return c.json({ message: 'Unauthorized' }, 401);
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, JWT_SECRET) as any;
    
    const parentId = c.req.param('id');
    if (decoded.parentId !== parentId) {
      return c.json({ message: 'Forbidden' }, 403);
    }

    c.set('parentId', decoded.parentId);
    await next();
  } catch (error) {
    return c.json({ message: 'Invalid token' }, 401);
  }
}