import { Hono } from 'hono';
import {
  getAllClasses,
  getClassById,
  createClass,
  updateClass,
  deleteClass,
} from '../controllers/classController.ts';

const classRoutes = new Hono();

// Get all classes
classRoutes.get('/', getAllClasses);

// Get a class by ID
classRoutes.get('/:id', getClassById);

// Create a new class
classRoutes.post('/', createClass);

// Update a class
classRoutes.put('/:id', updateClass);

// Partially update a class
classRoutes.patch('/:id', updateClass);


// Delete a class
classRoutes.delete('/:id', deleteClass);

export default classRoutes;