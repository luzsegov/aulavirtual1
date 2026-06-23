import pool from '../config/db.js';

/**
 * GET /api/users/carreras
 * Obtener lista de todas las carreras
 */
export const getCarreras = async (req, res) => {
    try {
        const queryText = 'SELECT id, nombre FROM carreras ORDER BY nombre ASC';
        const result = await pool.query(queryText);
        return res.status(200).json(result.rows);
    } catch (err) {
        console.error('Error al traer carreras de la BD:', err);
        return res.status(500).json({
            success: false,
            mensaje: 'Error al conectar con la base de datos de carreras.'
        });
    }
};

/**
 * GET /api/users/materias
 * Obtener lista de todas las materias
 */
export const getMaterias = async (req, res) => {
    try {
        const queryText = `
            SELECT m.id, m.nombre, c.nombre AS carrera_nombre 
            FROM materias m
            INNER JOIN carreras c ON m.carrera_id = c.id
            ORDER BY m.nombre ASC
        `;
        const result = await pool.query(queryText);
        return res.status(200).json(result.rows);
    } catch (err) {
        console.error('Error al traer la lista completa de materias:', err);
        return res.status(500).json({
            success: false,
            mensaje: 'Error al cargar materias desde la base de datos.'
        });
    }
};

/**
 * GET /api/users/calificaciones
 * Obtener calificaciones de un estudiante
 */
export const getCalificaciones = async (req, res) => {
    const { alumno_id } = req.query;

    if (!alumno_id) {
        return res.status(400).json({ success: false, mensaje: 'Falta el ID del alumno.' });
    }

    try {
        const queryText = `
            SELECT 
                m.id AS materia_id,
                m.nombre AS materia_nombre,
                m.semestre,
                u2.nombre AS profesor_nombre,
                c.nota AS nota_final
            FROM usuarios u
            INNER JOIN matriculas mat ON u.id = mat.usuario_id
            INNER JOIN materias m ON mat.carrera_id = m.carrera_id
            LEFT JOIN usuarios u2 ON m.docente_id = u2.id
            LEFT JOIN calificaciones c ON c.materia_id = m.id AND c.matricula_id = mat.id
            WHERE u.id = CAST($1 AS INTEGER)
            ORDER BY m.nombre ASC
        `;

        const result = await pool.query(queryText, [alumno_id]);
        return res.status(200).json(result.rows);

    } catch (err) {
        console.error('Error al obtener calificaciones de la BD:', err);
        return res.status(500).json({
            success: false,
            mensaje: 'Error al conectar con la base de datos de calificaciones.'
        });
    }
};

/**
 * GET /api/users/docente/materias
 * Obtener materias asignadas a un docente
 */
export const getDocenteMaterias = async (req, res) => {
    const { usuario_id } = req.query;

    if (!usuario_id) {
        return res.status(400).json({
            success: false,
            materias: [],
            mensaje: 'Falta el parámetro usuario_id.'
        });
    }

    try {
        const queryText = `
            SELECT 
                m.id, 
                m.nombre AS materia_nombre, 
                m.semestre, 
                c.nombre AS carrera_nombre
            FROM materias m
            INNER JOIN carreras c ON m.carrera_id = c.id
            WHERE m.docente_id = CAST($1 AS INTEGER)
            ORDER BY m.semestre ASC, m.nombre ASC
        `;

        const result = await pool.query(queryText, [usuario_id]);
        return res.status(200).json(result.rows);

    } catch (err) {
        console.error('Error al obtener materias del docente:', err);
        return res.status(500).json({
            success: false,
            mensaje: 'Error interno en la base de datos de asignaturas.'
        });
    }
};

/**
 * GET /api/users/docente/carreras
 * Obtener carreras asignadas a un docente
 */
export const getDocenteCarreras = async (req, res) => {
    const { usuario_id } = req.query;

    if (!usuario_id) {
        return res.status(400).json({ error: 'Falta el parámetro usuario_id' });
    }

    try {
        const queryText = `
            SELECT DISTINCT c.id, c.nombre 
            FROM carreras c
            INNER JOIN materias m ON m.carrera_id = c.id
            WHERE m.docente_id = CAST($1 AS INTEGER)
            ORDER BY c.nombre ASC
        `;
        const result = await pool.query(queryText, [usuario_id]);
        return res.json(result.rows);
    } catch (err) {
        console.error('Error al obtener carreras filtradas por docente:', err);
        return res.status(500).json({ error: 'Error al procesar consulta de carreras.' });
    }
};
