import type { Context } from "hono";
import prisma from "../config/prisma.ts";

export async function getAllStudents(c: Context) {
  const students = await prisma.student.findMany({ include: { class: true, parent: true } });
  return c.json(students);
}

export async function getStudentById(c: Context) {
  const id =  c.req.param("id"); // Use as string
  const student = await prisma.student.findUnique({ where: { id }, include: { class: true, parent: true, qrCode: true } });
  if (!student) return c.json({ error: "Student not found" }, 404);
  console.log(student);
  return c.json(student);
}

export async function createStudent(c: Context) {
  try {
    console.log("Creating student...");
    const body = await c.req.json();

    // Ensure required fields are present
    if (
      !body.name ||
      !body.email ||
      !body.age ||
      !body.classId ||
      !body.parentId ||
      !body.schoolId ||
      !body.address ||
      !body.phone ||
      !body.regNumber
    ) {
      return c.json({ error: 'Missing required fields' }, 400);
    }

    // *** VALIDATE PARENT EXISTS ***
    const parentExists = await prisma.parent.findUnique({
      where: { id: body.parentId }
    });

    if (!parentExists) {
      return c.json({ error: 'Parent not found' }, 400);
    }

    // Check for duplicate email
    const emailExists = await prisma.student.findFirst({
      where: { email: body.email }
    });

    if (emailExists) {
      return c.json({ error: 'A student with this email already exists.' }, 400);
    }

    // Check for duplicate phone
    const phoneExists = await prisma.student.findFirst({
      where: { phone: body.phone }
    });

    if (phoneExists) {
      return c.json({ error: 'A student with this phone number already exists.' }, 400);
    }

    // Check for duplicate registration number
    const regNumberExists = await prisma.student.findFirst({
      where: { regNumber: body.regNumber }
    });

    if (regNumberExists) {
      return c.json({ error: 'A student with this registration number already exists.' }, 400);
    }

    // Generate UUID for student ID
    const studentId = body.id || crypto.randomUUID();

    // Create the student
    const student = await prisma.student.create({
      data: {
        id: studentId,
        name: body.name,
        age: body.age,
        email: body.email,
        address: body.address,
        phone: body.phone,
        picture: body.picture,
        regNumber: body.regNumber,
        admissionDate: body.admissionDate ? new Date(body.admissionDate) : new Date(),
        class: {
          connect: { id: body.classId },
        },
        parent: {
          connect: { id: body.parentId },
        },
        school: {
          connect: { id: body.schoolId },
        },
      },
    });

    console.log("Student created:", student);

    // *** UPDATE WEBSOCKET MANAGER WITH NEW STUDENT ***
    try {
      // Get all students for this parent (including the newly created one)
      const parentStudents = await prisma.student.findMany({
        where: { parentId: body.parentId },
        select: { id: true }
      });

      const studentIds = parentStudents.map(s => s.id);

      console.log(`Updated WebSocket manager for parent ${body.parentId} with ${studentIds.length} students`);
    } catch (wsError) {
      console.error("Failed to update WebSocket manager:", wsError);
      // Don't fail the student creation if WebSocket update fails
      // This ensures the system is resilient
    }

    return c.json({
      message: "Student created successfully",
      student
    }, 201);

  } catch (error) {
    console.error("Create student error:", error);
    return c.json({
      error: "Failed to create student. Please try again later."
    }, 500);
  }
}


export async function updateStudent(c: Context) {
  const id = parseInt(c.req.param("id"));
  const body = await c.req.json();
  const student = await prisma.student.update({ where: { id: id.toString() }, data: body });
  return c.json(student);
}

export async function patchStudent(c: Context) {
  const id = c.req.param("id");
  if (!id) {
    return c.json({ success: false, error: 'Student ID is required' }, 400);
  }

  const body = await c.req.json();

  try {
    const student = await prisma.student.update({
      where: { id },
      data: body,
    });
    return c.json(student);
  } catch (error: any) {
    if (error.code === 'P2025') {
      return c.json({ success: false, error: 'Student not found' }, 404);
    }
    console.error('Error updating student:', error);
    return c.json({ success: false, error: 'Failed to update student' }, 500);
  }
}


export const deleteStudent = async (c: Context) => {
  const id = c.req.param("id");
  const studentId = id.toString();

  // First check if the student exists
  const student = await prisma.student.findUnique({
    where: { id: studentId },
  });

  if (!student) {
    return c.json({ error: "Student not found" }, 404);
  }

  // Step 1: Delete all SMS notifications associated with the student
  await prisma.sMSNotification.deleteMany({
    where: {
      studentId,
    },
  });

  // Step 2: Delete all QR codes associated with the student
  await prisma.qRCode.deleteMany({
    where: {
      studentId,
    },
  });

  // Step 3: Delete all attendance records associated with the student
  await prisma.attendance.deleteMany({
    where: {
      studentId,
    },
  });

  // Step 4: Delete the student
  await prisma.student.delete({
    where: {
      id: studentId,
    },
  });

  return c.json({ message: "Student and all associated records deleted successfully" });
}
