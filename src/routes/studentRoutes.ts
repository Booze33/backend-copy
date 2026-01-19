import { Hono } from 'hono';
import {
  getAllStudents,
  getStudentById,
  createStudent,
  updateStudent,
  deleteStudent,
  patchStudent,
} from '../controllers/studentController.ts';

const studentRoutes = new Hono();

// Get all students
studentRoutes.get('/', getAllStudents);

// Get a student by ID
studentRoutes.get('/:id', getStudentById);

// Create a new student
studentRoutes.post('/', createStudent);

// Update a student
studentRoutes.put('/:id', updateStudent);

// Partially update a student
studentRoutes.patch('/:id', patchStudent);

// Delete a student
studentRoutes.delete('/:id', deleteStudent);

export default studentRoutes;