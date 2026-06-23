import pool from '../config/db.js';
import bcrypt from 'bcryptjs';

/**
 * POST /api/auth/login
 * Autenticar usuario con cédula y contraseña
 */
export const login = async (req, res) => {
    const { cedula, password } = req.body;

    if (!cedula || !password) {
        return res.status(400).json({
            success: false,
            mensaje: 'Por favor, ingrese cédula y contraseña.'
        });
    }

    try {
        const queryText = `
            SELECT id, nombre, rol, password 
            FROM usuarios 
            WHERE TRIM(cedula) = $1
        `;
        const result = await pool.query(queryText, [cedula.toString().trim()]);

        if (result.rows.length > 0) {
            const user = result.rows[0];

            const storedPassword = user.password?.toString().trim();
            const plainPassword = password.toString().trim();
            const isHash = /^\$2[aby]\$/.test(storedPassword || '');
            const passwordMatches = isHash
                ? bcrypt.compareSync(plainPassword, storedPassword)
                : storedPassword === plainPassword;

            if (passwordMatches) {
                if (!isHash) {
                    const hashedPassword = bcrypt.hashSync(plainPassword, 10);
                    await pool.query('UPDATE usuarios SET password = $1 WHERE id = $2', [hashedPassword, user.id]);
                }
                const roleLimpio = user.rol ? user.rol.toLowerCase().trim() : 'estudiante';

                return res.status(200).json({
                    success: true,
                    user_id: user.id,
                    mensaje: '¡Inicio de sesión exitoso!',
                    id: user.id,
                    role: roleLimpio,
                    nombre: user.nombre,
                    carrera: 'Seleccionar Carrera'
                });
            } else {
                return res.status(401).json({
                    success: false,
                    mensaje: 'Contraseña incorrecta. Intente de nuevo.'
                });
            }
        } else {
            return res.status(404).json({
                success: false,
                mensaje: 'El usuario no existe en el sistema.'
            });
        }

    } catch (err) {
        console.error('Error en el servidor durante el login:', err);
        return res.status(500).json({
            success: false,
            mensaje: 'Error interno del servidor. Conexión fallida.'
        });
    }
};

/**
 * POST /api/auth/register
 * Registrar nueva cuenta de usuario
 * ✅ CORREGIDO: Removidos los ON CONFLICT problemáticos usando validaciones manuales seguras
 */
export const register = async (req, res) => {
    const { nombre, cedula, email, password, rol, carrera_id, materia_id } = req.body;

    if (!nombre || !cedula || !email || !password || !rol) {
        return res.status(400).json({
            success: false,
            mensaje: 'Todos los campos obligatorios deben estar completos.'
        });
    }

    let client;

    try {
        // 1. Validación previa: Verificar si el correo o cédula ya existen antes de abrir transacciones
        const userCheck = 'SELECT id FROM usuarios WHERE email = $1 OR cedula = $2';
        const checkRes = await pool.query(userCheck, [email.trim(), cedula.toString().trim()]);

        if (checkRes.rows.length > 0) {
            return res.status(400).json({
                success: false,
                mensaje: 'La cédula o el correo electrónico ya se encuentran registrados.'
            });
        }

        // Conectar cliente para iniciar la transacción
        client = await pool.connect();
        await client.query('BEGIN');

        // 2. Insertar el usuario en la tabla principal
        const insertUsuarioQuery = `
            INSERT INTO usuarios (nombre, cedula, email, password, rol)
            VALUES ($1, $2, $3, $4, $5)
            RETURNING id;
        `;
        const usuarioValues = [
            nombre.trim(),
            cedula.toString().trim(),
            email.trim(),
            bcrypt.hashSync(password.toString().trim(), 10),
            rol.toLowerCase().trim()
        ];
        
        const usuarioResult = await client.query(insertUsuarioQuery, usuarioValues);
        const nuevoUsuarioId = usuarioResult.rows[0].id;
        const rolLimpio = rol.toLowerCase().trim();

        // 3. Flujo condicional según el Rol (Sin usar ON CONFLICT)
        if (rolLimpio === 'estudiante') {
            // Verificar si por algún motivo ya existiera en la tabla estudiantes
            const estCheck = 'SELECT usuario_id FROM estudiantes WHERE usuario_id = $1';
            const estRes = await client.query(estCheck, [nuevoUsuarioId]);

            if (estRes.rows.length === 0) {
                const insertEstudianteQuery = 'INSERT INTO estudiantes (usuario_id, carrera_id) VALUES ($1, $2)';
                await client.query(insertEstudianteQuery, [nuevoUsuarioId, carrera_id ? parseInt(carrera_id) : null]);
            }

        } else if (rolLimpio === 'docente') {
            // Verificar si ya existiera en la tabla docentes
            const docCheck = 'SELECT usuario_id FROM docentes WHERE usuario_id = $1';
            const docRes = await client.query(docCheck, [nuevoUsuarioId]);

            if (docRes.rows.length === 0) {
                const insertDocenteQuery = 'INSERT INTO docentes (usuario_id) VALUES ($1)';
                await client.query(insertDocenteQuery, [nuevoUsuarioId]);
            }

            // Asignar materia correspondiente si viene informada
            if (materia_id) {
                const asignarMateriaQuery = `
                    UPDATE materias 
                    SET docente_id = $1 
                    WHERE id = $2;
                `;
                await client.query(assignarMateriaQuery, [nuevoUsuarioId, parseInt(materia_id)]);
            }
        }

        await client.query('COMMIT');
        return res.status(201).json({
            success: true,
            mensaje: 'Cuenta creada exitosamente.'
        });

    } catch (err) {
        if (client) await client.query('ROLLBACK');
        console.error('Error al intentar registrar la cuenta:', err);
        return res.status(500).json({
            success: false,
            mensaje: 'Error en el servidor al crear la cuenta de usuario.'
        });
    } finally {
        if (client) client.release();
    }
};