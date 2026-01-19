import type { Context } from "hono";
import prisma from "../config/prisma.ts";

export async function getAllClasses(c: Context) {
  const classes = await prisma.class.findMany({ include: { students: true } });
  return c.json(classes);
}

export async function getClassById(c: Context) {
  const id = c.req.param("id");
  const classData = await prisma.class.findUnique({ where: { id }, include: { students: true } });
  if (!classData) return c.json({ error: "Class not found" }, 404);
  return c.json(classData);
}

export async function createClass(c: Context) {
  const body = await c.req.json();
  
  // Extract students array and other data
  const { students, ...classInfo } = body;
  
  // Transform the data for Prisma
  const classData = await prisma.class.create({
    data: {
      ...classInfo,
      students: students ? {
        connect: students.map((studentId: string) => ({ id: studentId }))
      } : undefined
    }
  });
  
  return c.json(classData, 201);
}

export async function patchClass(c: Context) {
  const id = c.req.param("id");
  const body = await c.req.json();
  const classData = await prisma.class.update({ where: { id }, data: body });
  return c.json(classData);
}

export async function updateClass(c: Context) {
  const id = c.req.param("id");
  const { studentIds, ...classData } = await c.req.json();
  
  // First update the class data
  const updatedClass = await prisma.class.update({ 
    where: { id }, 
    data: classData 
  });
  
  // If studentIds are provided, update the student relationships
  if (Array.isArray(studentIds)) {
    // First, get all current students in the class
    const currentStudents = await prisma.student.findMany({
      where: { classId: id },
      select: { id: true }
    });
    
    const currentStudentIds = currentStudents.map(s => s.id);
    const studentsToAdd = studentIds.filter((id: string) => !currentStudentIds.includes(id));
    const studentsToRemove = currentStudentIds.filter((id: string) => !studentIds.includes(id));
    
    // Update all students that need to be added
    if (studentsToAdd.length > 0) {
      await prisma.student.updateMany({
        where: { id: { in: studentsToAdd } },
        data: { classId: id }
      });
    }
    
    // Update all students that need to be removed (assign to a default class instead of null)
    if (studentsToRemove.length > 0) {
      // First, try to find the default 'Unassigned' class
      let defaultClass = await prisma.class.findFirst({
        where: { name: 'Unassigned' }
      });

      // If it doesn't exist, create it
      if (!defaultClass) {
        defaultClass = await prisma.class.create({
          data: {
            name: 'Unassigned',
            description: 'Default class for unassigned students'
          }
        });
      }
      
      // Assign students to the default class
      await prisma.student.updateMany({
        where: { id: { in: studentsToRemove } },
        data: { classId: defaultClass.id }
      });
    }
  }
  
  // Return the updated class with its students
  const result = await prisma.class.findUnique({
    where: { id },
    include: { students: true }
  });
  
  return c.json(result);
}

export async function deleteClass(c: Context) {
  const id = c.req.param("id");
  
  try {
    // First check if the class exists
    const existing = await prisma.class.findUnique({ where: { id } });
    if (!existing) {
      return c.json({ error: "Class not found" }, 404);
    }
    
    // Use a transaction to delete associated records first
    await prisma.$transaction(async (prisma) => {
      // Delete associated attendance records
      await prisma.attendance.deleteMany({
        where: { classId: id },
      });
      
      // Delete associated students
      await prisma.student.deleteMany({
        where: { classId: id },
      });
      
      // Finally, delete the class
      await prisma.class.delete({
        where: { id },
      });
    });
    
    return c.json({ message: "Class deleted" });
  } catch (error) {
    return c.json({ error: "Error deleting class" }, 500);
  }
}
