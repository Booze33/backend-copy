import { Hono } from 'hono';
import { getAllSchools, getSchoolById, createSchool, updateSchool, deleteSchool, createSchoolTerm, setActiveTerm } from '../controllers/schoolController.ts';

const schoolRoutes = new Hono();

// Get all schools
schoolRoutes.get('/', getAllSchools);

// Get a school by ID
schoolRoutes.get('/:id', getSchoolById);

// Create a new school
schoolRoutes.post('/', createSchool);

// Update a school
schoolRoutes.put('/:id', updateSchool);

// Partially update a school
schoolRoutes.patch('/:id', updateSchool);

// Delete a school
schoolRoutes.delete('/:id', deleteSchool);
schoolRoutes.post('/:id/terms', createSchoolTerm);
schoolRoutes.patch('/:id/terms/:termId/activate', setActiveTerm);

export default schoolRoutes;
