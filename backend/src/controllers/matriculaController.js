import pool from '../config/db.js';

/**
 * POST /api/matriculas/validar
 * Validar matriculación con clave de acceso (Materia)
 */
export const validateMatricula = async (req, res) => {
    // 🔄 Recibimos materia_id desde el frontend
    const { usuario_id, materia_id, clave_ingresada } = req.body;

    if (!usuario_id || !materia_id || !clave_ingresada) {
        return res.status(400).json({
            success: false,
            mensaje: 'Datos insuficientes para procesar la solicitud.'
        });
    }

    try {
        // 🔍 Buscamos la clave y el nombre directamente en la tabla MATERIAS
        const materiaQuery = 'SELECT clave_seguridad, nombre, carrera_id FROM materias WHERE id = $1';
        const materiaRes = await pool.query(materiaQuery, [materia_id]);

        if (materiaRes.rows.length === 0) {
            return res.status(404).json({ success: false, mensaje: 'Materia no encontrada.' });
        }

        const materia = materiaRes.rows[0];

        // 🔑 Validamos la clave de la materia
        if (materia.clave_seguridad !== clave_ingresada) {
            return res.status(401).json({
                success: false,
                mensaje: '🔑 Clave de acceso incorrecta. Intente de nuevo.'
            });
        }

        // Verificamos si el alumno ya está registrado en la matrícula de esa carrera
        const matriculaCheck = 'SELECT id FROM matriculas WHERE usuario_id = $1 AND carrera_id = $2';
        const matRes = await pool.query(matriculaCheck, [usuario_id, materia.carrera_id]);

        let yaMatriculado = matRes.rows.length > 0;

        return res.status(200).json({
            success: true,
            carrera_nombre: materia.nombre, // Retornamos el nombre de la materia para la UI
            carrera_id: materia.carrera_id, // Enviamos el carrera_id que sacamos de la materia
            yaMatriculado: yaMatriculado
        });

    } catch (err) {
        console.error('Error en el proceso de validación/matriculación:', err);
        return res.status(500).json({ success: false, mensaje: 'Error interno en el servidor.' });
    }
};

/**
 * POST /api/matriculas/confirmar
 * Confirmar matrícula de estudiante en carrera
 * ✅ CORREGIDO: Removido el ON CONFLICT problemático para evitar errores de restricción
 */
export const confirmarMatricula = async (req, res) => {
    const { usuario_id, carrera_id } = req.body;

    if (!usuario_id || !carrera_id) {
        return res.status(400).json({
            success: false,
            mensaje: 'Datos de matrícula incompletos en la solicitud.'
        });
    }

    try {
        // 1. Validar que la carrera exista
        const carreraQuery = 'SELECT nombre FROM carreras WHERE id = $1';
        const carreraRes = await pool.query(carreraQuery, [carrera_id]);

        if (carreraRes.rows.length === 0) {
            return res.status(404).json({
                success: false,
                mensaje: 'La carrera seleccionada no existe.'
            });
        }

        // 2. Verificar de manera manual y segura si el estudiante ya cuenta con un registro
        const estudianteCheck = 'SELECT usuario_id FROM estudiantes WHERE usuario_id = $1';
        const estudianteRes = await pool.query(estudianteCheck, [usuario_id]);

        if (estudianteRes.rows.length > 0) {
            // Si el registro ya existe, actualizamos su carrera con un UPDATE lineal
            const updateEstudiante = 'UPDATE estudiantes SET carrera_id = $2 WHERE usuario_id = $1';
            await pool.query(updateEstudiante, [usuario_id, carrera_id]);
        } else {
            // Si no existe, insertamos el nuevo registro limpiamente
            const insertEstudianteSimple = 'INSERT INTO estudiantes (usuario_id, carrera_id) VALUES ($1, $2)';
            await pool.query(insertEstudianteSimple, [usuario_id, carrera_id]);
        }

        // 3. Verificar y asentar el registro correspondiente en la tabla matriculas
        const checkMatriculaDirecta = 'SELECT id FROM matriculas WHERE usuario_id = $1 AND carrera_id = $2';
        const resCheck = await pool.query(checkMatriculaDirecta, [usuario_id, carrera_id]);

        if (resCheck.rows.length === 0) {
            await pool.query(
                "INSERT INTO matriculas (usuario_id, carrera_id, estado) VALUES ($1, $2, 'activo')",
                [usuario_id, carrera_id]
            );
        }

        return res.status(200).json({
            success: true,
            mensaje: '🎉 ¡Proceso completado! Te has matriculado exitosamente.'
        });

    } catch (err) {
        console.error('❌ ERROR DETALLADO EN POSTGRESQL:', err.message);
        return res.status(500).json({
            success: false,
            mensaje: 'Error interno al procesar la matrícula.'
        });
    }
};

/**
 * GET /api/matriculas/obtener-materias
 * Obtener materias por carrera y semestre para docente
 */
export const obtenerMateriasPorCarrera = async (req, res) => {
    const { usuario_id, carrera_id, semestre, ano_academico } = req.query;

    if (!usuario_id || !carrera_id) {
        return res.status(400).json({
            error: 'Faltan parámetros requeridos (usuario_id o carrera_id)'
        });
    }

    try {
        let añoRecibido = semestre || ano_academico;
        let queryText = '';
        let queryParams = [];

        if (añoRecibido) {
            let numeroSemestre = 1;
            const textoLimpio = añoRecibido.toString().toLowerCase().trim();

            if (textoLimpio.includes('primero') || textoLimpio.includes('primer') || textoLimpio.includes('1')) {
                numeroSemestre = 1;
            } else if (textoLimpio.includes('segundo') || textoLimpio.includes('2')) {
                numeroSemestre = 2;
            } else if (textoLimpio.includes('tercero') || textoLimpio.includes('tercer') || textoLimpio.includes('3')) {
                numeroSemestre = 3;
            } else if (textoLimpio.includes('cuarto') || textoLimpio.includes('4')) {
                numeroSemestre = 4;
            } else {
                numeroSemestre = parseInt(añoRecibido) || 1;
            }

            queryText = `
                SELECT id, nombre, semestre 
                FROM materias m
                WHERE m.docente_id = CAST($1 AS INTEGER) 
                  AND m.carrera_id = CAST($2 AS INTEGER)
                  AND m.semestre = CAST($3 AS INTEGER)
                ORDER BY m.nombre ASC
            `;
            queryParams = [usuario_id, carrera_id, numeroSemestre];
        } else {
            queryText = `
                SELECT id, nombre, semestre 
                FROM materias m
                WHERE m.docente_id = CAST($1 AS INTEGER) 
                  AND m.carrera_id = CAST($2 AS INTEGER)
                ORDER BY m.semestre ASC, m.nombre ASC
            `;
            queryParams = [usuario_id, carrera_id];
        }

        const result = await pool.query(queryText, queryParams);
        return res.json(result.rows);

    } catch (err) {
        console.error('❌ Error crítico en la consulta de materias:', err.message);
        return res.status(500).json({
            error: 'Error al filtrar asignaturas en el servidor.'
        });
    }
};