import express from 'express';
import {
    validateMatricula,
    confirmarMatricula,
    obtenerMateriasPorCarrera
} from '../controllers/matriculaController.js';

const router = express.Router();

/**
 * POST /api/matriculas/validar
 * Validar matriculación
 */
router.post('/validar', validateMatricula);

/**
 * POST /api/matriculas/confirmar
 * Confirmar matriculación
 */
router.post('/confirmar', confirmarMatricula);

/**
 * GET /api/matriculas/obtener-materias
 * Obtener materias por carrera
 */
router.get('/obtener-materias', obtenerMateriasPorCarrera);

export default router;
