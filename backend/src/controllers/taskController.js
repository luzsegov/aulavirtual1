import pool from '../config/db.js';

/**
 * GET /api/tasks/panel
 * Obtener panel de evaluaciones (tareas) de una materia
 */
export const getPanel = async (req, res) => {
    const { materia_id } = req.query;

    if (!materia_id || materia_id === 'undefined' || materia_id === 'null') {
        return res.status(400).json({
            success: false,
            mensaje: 'Falta el parámetro materia_id válido.'
        });
    }

    try {
        const queryText = `
            SELECT 
                id, 
                titulo, 
                descripcion, 
                TO_CHAR(fecha, 'YYYY-MM-DD') AS fecha, 
                TO_CHAR(hora, 'HH24:MI') AS hora, 
                formatos, 
                visibilidad,
                0 AS entregados,   
                0 AS calificados   
            FROM tareas 
            WHERE materia_id = CAST($1 AS INTEGER)
            ORDER BY id DESC
        `;
        const result = await pool.query(queryText, [materia_id]);
        return res.status(200).json(result.rows);

    } catch (err) {
        console.error('❌ Error en el servidor al obtener tareas:', err.message);
        return res.status(500).json({ error: 'Error al cargar los instrumentos de evaluación.' });
    }
};

/**
 * POST /api/tasks/create
 * Crear nueva evaluación (tarea)
 */
export const createTask = async (req, res) => {
    const { materia_id, usuario_id, titulo, descripcion, fecha, hora, formatos, visibilidad } = req.body;

    if (!materia_id || !usuario_id || !titulo || !fecha || !hora) {
        return res.status(400).json({
            success: false,
            mensaje: 'Campos obligatorios faltantes en la solicitud.'
        });
    }

    try {
        const queryText = `
            INSERT INTO tareas (materia_id, usuario_id, titulo, descripcion, fecha, hora, formatos, visibilidad)
            VALUES (CAST($1 AS INTEGER), CAST($2 AS INTEGER), $3, $4, $5, $6, $7, $8)
            RETURNING id
        `;

        const values = [
            parseInt(materia_id),
            parseInt(usuario_id),
            titulo.trim(),
            descripcion || null,
            fecha,
            hora,
            formatos || null,
            visibilidad || 'visible'
        ];

        await pool.query(queryText, values);
        return res.status(201).json({
            success: true,
            mensaje: '🎉 Tarea registrada de forma exitosa.'
        });
    } catch (err) {
        console.error('❌ Error al insertar nueva tarea en PostgreSQL:', err.message);
        return res.status(500).json({
            success: false,
            mensaje: 'Error al registrar la tarea en la base de datos.'
        });
    }
};

/**
 * POST /api/tasks/visibility
 * Cambiar visibilidad de evaluaciones
 */
export const updateVisibility = async (req, res) => {
    const { tarea_id, visibilidad } = req.body;

    if (!tarea_id || !visibilidad) {
        return res.status(400).json({
            success: false,
            mensaje: 'Datos insuficientes.'
        });
    }

    try {
        const queryText = `
            UPDATE tareas 
            SET visibilidad = $1 
            WHERE id = CAST($2 AS INTEGER)
        `;
        await pool.query(queryText, [visibilidad.trim(), tarea_id]);
        return res.status(200).json({
            success: true,
            mensaje: 'Visibilidad modificada con éxito.'
        });

    } catch (err) {
        console.error('Error al cambiar visibilidad:', err);
        return res.status(500).json({
            success: false,
            mensaje: 'No se pudo actualizar el estado en el servidor.'
        });
    }
};

/**
 * GET /api/tasks/alumnos
 * Obtener listado de alumnos inscritos en una materia
 */
export const getAlumnosPorMateria = async (req, res) => {
    const { materia_id } = req.query;

    if (!materia_id) {
        return res.status(400).json({
            success: false,
            mensaje: 'Falta el parámetro materia_id.'
        });
    }

    try {
        const queryText = `
            SELECT 
                u.id AS alumno_id,
                u.cedula,
                u.nombre AS alumno_nombre,
                mat.id AS matricula_id,
                c.nota
            FROM usuarios u
            INNER JOIN matriculas mat ON u.id = mat.usuario_id
            INNER JOIN materias m ON mat.carrera_id = m.carrera_id
            LEFT JOIN calificaciones c ON c.matricula_id = mat.id AND c.materia_id = m.id
            WHERE m.id = CAST($1 AS INTEGER) 
              AND LOWER(TRIM(u.rol)) = 'estudiante'
              AND mat.estado = 'activo'
            ORDER BY u.nombre ASC
        `;
        const result = await pool.query(queryText, [materia_id]);
        return res.status(200).json(result.rows);
    } catch (err) {
        console.error('Error al obtener alumnos para la planilla:', err);
        return res.status(500).json({
            success: false,
            mensaje: 'Error interno al obtener el listado de alumnos.'
        });
    }
};

/**
 * POST /api/tasks/calificaciones
 * Guardar/actualizar calificaciones
 */
export const saveCalificaciones = async (req, res) => {
    const { calificaciones } = req.body;

    if (!calificaciones || !Array.isArray(calificaciones)) {
        return res.status(400).json({
            success: false,
            mensaje: 'Datos de calificaciones inválidos.'
        });
    }

    let client;

    try {
        client = await pool.connect();
        await client.query('BEGIN');

        const upsertText = `
            INSERT INTO calificaciones (matricula_id, materia_id, nota)
            VALUES (CAST($1 AS INTEGER), CAST($2 AS INTEGER), CAST($3 AS NUMERIC))
            ON CONFLICT (matricula_id, materia_id) 
            DO UPDATE SET nota = EXCLUDED.nota
        `;

        for (let cal of calificaciones) {
            await client.query(upsertText, [cal.matricula_id, cal.materia_id, cal.nota || 0]);
        }

        await client.query('COMMIT');
        return res.status(200).json({
            success: true,
            mensaje: '¡Calificaciones procesadas con éxito!'
        });
    } catch (err) {
        if (client) await client.query('ROLLBACK');
        console.error('Error crítico al guardar calificaciones:', err);
        return res.status(500).json({
            success: false,
            mensaje: 'Error interno al guardar los cambios en la base de datos.'
        });
    } finally {
        if (client) client.release();
    }
};
