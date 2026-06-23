import express from 'express';
import {
    getCarreras,
    getMaterias,
    getCalificaciones,
    getDocenteMaterias,
    getDocenteCarreras
} from '../controllers/userController.js';

const router = express.Router();

/**
 * GET /api/users/carreras
 * Obtener todas las carreras
 */
router.get('/carreras', getCarreras);

/**
 * GET /api/users/materias
 * Obtener todas las materias
 */
router.get('/materias', getMaterias);

/**
 * GET /api/users/calificaciones
 * Obtener calificaciones de un estudiante
 */
router.get('/calificaciones', getCalificaciones);

/**
 * GET /api/users/docente/materias
 * Obtener materias asignadas a un docente
 */
router.get('/docente/materias', getDocenteMaterias);

/**
 * GET /api/users/docente/carreras
 * Obtener carreras asignadas a un docente
 */
router.get('/docente/carreras', getDocenteCarreras);

export default router;
