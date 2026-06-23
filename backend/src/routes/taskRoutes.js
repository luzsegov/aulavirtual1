import express from 'express';
import {
    getPanel,
    createTask,
    updateVisibility,
    getAlumnosPorMateria,
    saveCalificaciones
} from '../controllers/taskController.js';

const router = express.Router();

/**
 * GET /api/tasks/panel
 * Obtener panel de tareas/evaluaciones
 */
router.get('/panel', getPanel);

/**
 * POST /api/tasks/create
 * Crear nueva tarea
 */
router.post('/create', createTask);

/**
 * POST /api/tasks/visibility
 * Actualizar visibilidad de tarea
 */
router.post('/visibility', updateVisibility);

/**
 * GET /api/tasks/alumnos
 * Obtener alumnos por materia
 */
router.get('/alumnos', getAlumnosPorMateria);

/**
 * POST /api/tasks/calificaciones
 * Guardar calificaciones
 */
router.post('/calificaciones', saveCalificaciones);

export default router;
