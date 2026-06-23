import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import pg from 'pg';
import path from 'path';
import fs from 'fs';
import multer from 'multer';
import bcrypt from 'bcryptjs';
const { Pool } = pg;

const app = express();
const PORT = Number(process.env.PORT) || 3000;

// Asegurar existencia del directorio de uploads
const uploadsDir = path.resolve('legacy/uploads');
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
}

// Configuración de almacenamiento de archivos con Multer
const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadsDir),
    filename: (req, file, cb) => {
        const extensions = {
            'image/jpeg': '.jpg',
            'image/png': '.png',
            'image/webp': '.webp'
        };
        const ext = extensions[file.mimetype];
        const safeName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
        cb(null, safeName);
    }
});

const upload = multer({
    storage,
    limits: { fileSize: 3 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
        const isAllowed = allowedTypes.has(file.mimetype);
        cb(isAllowed ? null : new Error('Formato de imagen no permitido.'), isAllowed);
    }
});

// Middlewares globales
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true })); 
app.use(express.static(path.resolve('legacy')));

// Servir la página de inicio desde la carpeta legacy
app.get('/', (req, res) => {
    res.sendFile(path.resolve('legacy/Index.html'));
});

app.get('/api/health', async (req, res) => {
    try {
        await pool.query('SELECT 1');
        return res.json({ status: 'OK', database: 'connected' });
    } catch {
        return res.status(503).json({ status: 'DEGRADED', database: 'disconnected' });
    }
});

// Configuración de conexión a PostgreSQL
const pool = new Pool({
    user: process.env.DB_USER || 'postgres',
    host: process.env.DB_HOST || 'localhost',
    database: process.env.DB_NAME || 'aula_virtual',
    password: process.env.DB_PASSWORD,
    port: Number(process.env.DB_PORT) || 5432,
    max: 20, 
    idleTimeoutMillis: 30000, 
    connectionTimeoutMillis: 10000,
});

/* CONFIGURACIÓN DE ALMACENAMIENTO PARA ENTREGAS DE ALUMNOS (AGREGADO) */
const storageEntregas = multer.diskStorage({
    destination: function (req, file, cb) {
        const rutaUploads = './legacy/uploads/';
        
        // Verificamos si la carpeta 'uploads' existe, si no, la crea automáticamente
        if (!fs.existsSync(rutaUploads)){
            fs.mkdirSync(rutaUploads, { recursive: true });
        }
        
        cb(null, rutaUploads); 
    },
    filename: function (req, file, cb) {
        // Genera un nombre único con la fecha actual para evitar colisiones de archivos
        const sufijoUnico = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, 'entrega-' + sufijoUnico + path.extname(file.originalname));
    }
});

const uploadEntrega = multer({ storage: storageEntregas });

pool.connect((err, client, release) => {
    if (err) {
        return console.error('❌ Error crítico al conectar a PostgreSQL:', err.stack);
    }
    release();
    console.log('🐘 Conexión establecida con la base de datos "aula_virtual"');
});

/* RUTA: REGISTRO DE CUENTAS (ACTUALIZADA PARA MÚLTIPLES MATERIAS */
app.post('/api/registrar', async (req, res) => {
    // 👈 ACTUALIZADO: Ahora extraemos 'materias_ids' (un array) en lugar de 'materia_id'
    const { nombre, cedula, email, password, rol, carrera_id, materias_ids } = req.body;

    if (!nombre || !cedula || !email || !password || !rol) {
        return res.status(400).json({ 
            success: false, 
            mensaje: 'Todos los campos obligatorios deben estar completos.',
            error: 'Campos incompletos.'
        });
    }

    let client;

    try {
        // 1. Validación previa manual: Verificar si la cédula o el email ya existen
        const userCheck = 'SELECT id FROM usuarios WHERE cedula = $1 OR email = $2';
        const checkRes = await pool.query(userCheck, [cedula.toString().trim(), email.trim()]);

        if (checkRes.rows.length > 0) {
            return res.status(400).json({
                success: false,
                mensaje: 'La cédula o el correo electrónico ya se encuentran registrados.',
                error: 'Usuario duplicado.'
            });
        }

        client = await pool.connect();
        await client.query('BEGIN');

        // 2. Insertar en la tabla principal "usuarios"
        const insertUsuarioQuery = `
            INSERT INTO usuarios (nombre, cedula, email, password, rol)
            VALUES ($1, $2, $3, $4, $5)
            RETURNING id;
        `;
        const hashedPassword = bcrypt.hashSync(password.toString().trim(), 10);
        const usuarioValues = [
            nombre.trim(), 
            cedula.toString().trim(), 
            email.trim(), 
            hashedPassword, 
            rol.toLowerCase().trim()
        ];
        
        const usuarioResult = await client.query(insertUsuarioQuery, usuarioValues);
        const nuevoUsuarioId = usuarioResult.rows[0].id;
        const rolLimpio = rol.toLowerCase().trim();

        // 3. Evaluar e insertar según el rol seleccionado
        if (rolLimpio === 'estudiante') {
            const insertEstudianteQuery = `
                INSERT INTO estudiantes (usuario_id, carrera_id)
                VALUES ($1, $2);
            `;
            await client.query(insertEstudianteQuery, [nuevoUsuarioId, carrera_id ? parseInt(carrera_id, 10) : null]);

            if (carrera_id) {
                const insertMatriculaQuery = `
                    INSERT INTO matriculas (usuario_id, carrera_id, estado)
                    VALUES ($1, $2, 'activo');
                `;
                await client.query(insertMatriculaQuery, [nuevoUsuarioId, parseInt(carrera_id, 10)]);
            }

        } else if (rolLimpio === 'docente') {
            const insertDocenteQuery = `
                INSERT INTO docentes (usuario_id)
                VALUES ($1);
            `;
            await client.query(insertDocenteQuery, [nuevoUsuarioId]);

            // 👈 NUEVO Y AUTOMÁTICO: Recorremos todas las materias seleccionadas en los cuadritos
            if (materias_ids && Array.isArray(materias_ids) && materias_ids.length > 0) {
                const asignarMateriaQuery = `
                    UPDATE materias 
                    SET docente_id = $1 
                    WHERE id = $2;
                `;
                
                // El bucle asincrónico ejecuta el UPDATE uno por uno de forma segura dentro de la transacción
                for (const mId of materias_ids) {
                    await client.query(asignarMateriaQuery, [nuevoUsuarioId, parseInt(mId, 10)]);
                }
            }
        }

        await client.query('COMMIT');
        return res.status(201).json({ 
            success: true, 
            mensaje: 'Cuenta creada exitosamente. Se han vinculado tus asignaturas.',
            message: 'Cuenta creada exitosamente.'
        });

    } catch (err) {
        if (client) await client.query('ROLLBACK');
        console.error('Error al intentar registrar la cuenta:', err);
        return res.status(500).json({ 
            success: false, 
            mensaje: 'No se pudo crear la cuenta por un error interno en el servidor.',
            error: 'No se pudo crear la cuenta.'
        });
    } finally {
        if (client) client.release();
    }
});
/* RUTAS: INCORPORACIÓN PARA PANEL DE ALUMNO */
app.get('/api/obtener_matricula_alumno', async (req, res) => {
    const { usuario_id } = req.query;

    if (!usuario_id || usuario_id === 'undefined' || usuario_id === 'null') {
        return res.status(400).json({ success: false, matriculado: false, mensaje: 'Falta el parámetro usuario_id válido.', error: 'ID inválido.' });
    }

    try {
        const matriculaQuery = `
            SELECT carrera_id 
            FROM matriculas 
            WHERE usuario_id = CAST($1 AS INTEGER) AND estado = 'activo'
            LIMIT 1;
        `;
        const matriculaResult = await pool.query(matriculaQuery, [usuario_id]);

        if (matriculaResult.rows.length === 0) {
            return res.status(200).json({ 
                success: true, 
                matriculado: false, 
                materias: [],
                mensaje: 'El alumno no se encuentra matriculado en ninguna carrera activa.' 
            });
        }

        const carreraId = matriculaResult.rows[0].carrera_id;

        const materiasQuery = `
            SELECT 
                m.id, 
                m.nombre, 
                m.semestre, 
                COALESCE(u.nombre, 'Sin docente asignado') AS docente_nombre
            FROM materias m
            LEFT JOIN usuarios u ON m.docente_id = u.id
            WHERE m.carrera_id = CAST($1 AS INTEGER)
            ORDER BY m.semestre ASC, m.nombre ASC;
        `;
        const materiasResult = await pool.query(materiasQuery, [carreraId]);

        return res.status(200).json({
            success: true,
            matriculado: true,
            carrera_id: carreraId,
            materias: materiasResult.rows
        });

    } catch (err) {
        console.error('❌ Error al obtener la matrícula y materias del alumno:', err);
        return res.status(500).json({ 
            success: false, 
            matriculado: false,
            materias: [],
            mensaje: 'Error interno en el servidor al verificar estado del alumno.',
            error: 'Error interno del servidor.' 
        });
    }
});

// ==========================================================================
// 🎓 RUTA 1: EL PROPIO ALUMNO SE INSCRIBE (Valida la clave de la materia)
// ==========================================================================
app.post('/api/matricular_alumno', async (req, res) => {
    const { usuario_id, carrera_id, materia_id, semestre, clave_seguridad } = req.body; 

    if (!usuario_id || !materia_id) {
        return res.status(400).json({ error: 'Faltan parámetros obligatorios.' });
    }

    try {
        // 1. Buscamos la clave en la tabla materias
        const materiaQuery = `SELECT id, clave_seguridad FROM materias WHERE id = CAST($1 AS INTEGER)`;
        const materiaResult = await pool.query(materiaQuery, [materia_id]);

        if (materiaResult.rows.length === 0) {
            return res.status(404).json({ error: 'La materia especificada no existe.' });
        }

        const claveSistema = materiaResult.rows[0].clave_seguridad;

        // 2. Validamos de forma estricta la clave que ingresó el alumno
        if (claveSistema && claveSistema.trim() !== "") {
            if (!clave_seguridad || clave_seguridad.trim() !== claveSistema.trim()) {
                return res.status(400).json({ error: 'La clave de acceso a esta asignatura es incorrecta.' });
            }
        }

        // 3. Verificamos si ya está matriculado para no duplicar
        const verificarQuery = `SELECT id FROM matriculas WHERE usuario_id = CAST($1 AS INTEGER) AND materia_id = CAST($2 AS INTEGER)`;
        const existeMatricula = await pool.query(verificarQuery, [usuario_id, materia_id]);

        if (existeMatricula.rows.length > 0) {
            return res.status(400).json({ error: 'Ya te encuentras matriculado en esta materia.' });
        }

        // 4. Insertamos la matrícula activa
        const insertarQuery = `
            INSERT INTO matriculas (usuario_id, carrera_id, materia_id, semestre, estado)
            VALUES (CAST($1 AS INTEGER), $2 ? CAST($2 AS INTEGER) : null, CAST($3 AS INTEGER), $4, 'activo');
        `;
        await pool.query(insertarQuery, [usuario_id, carrera_id || null, materia_id, semestre || '1']);
        return res.sendStatus(201);

    } catch (error) {
        console.error('❌ Error en matriculación de Alumno:', error.message);
        return res.status(500).json({ error: 'Error al procesar la inscripción.' });
    }
});

/* RUTA: PERFIL ALUMNO */
app.get('/api/perfil_alumno/:usuario_id', async (req, res) => {
    const { usuario_id } = req.params;

    if (!usuario_id || usuario_id === 'undefined' || usuario_id === 'null') {
        return res.status(400).json({ success: false, mensaje: 'Falta el parámetro usuario_id válido.', error: 'ID de usuario ausente.' });
    }

    try {
        const usuarioQuery = `
            SELECT id, nombre, TRIM(cedula) AS cedula, email, telefono, foto_url
            FROM usuarios
            WHERE id = CAST($1 AS INTEGER) AND LOWER(TRIM(rol)) = 'estudiante'
        `;
        const usuarioResult = await pool.query(usuarioQuery, [usuario_id]);

        if (usuarioResult.rows.length === 0) {
            return res.status(404).json({ success: false, mensaje: 'Estudiante no encontrado en el sistema.', error: 'No encontrado.' });
        }

        const carreraQuery = `
            SELECT c.nombre AS carrera_nombre
            FROM matriculas m
            INNER JOIN carreras c ON m.carrera_id = c.id
            WHERE m.usuario_id = CAST($1 AS INTEGER) AND m.estado = 'activo'
            LIMIT 1
        `;
        const carreraResult = await pool.query(carreraQuery, [usuario_id]);
        
        const alumno = usuarioResult.rows[0];
        const carrera = carreraResult.rows[0]?.carrera_nombre || 'No matriculado aún';

        return res.status(200).json({
            success: true,
            id: alumno.id,
            nombre: alumno.nombre,
            cedula: alumno.cedula,
            email: alumno.email,
            telefono: alumno.telefono || '',
            foto_url: alumno.foto_url || '',
            carrera: carrera
        });
    } catch (err) {
        console.error('❌ Error crítico en GET /api/perfil_alumno/:usuario_id ->', err);
        return res.status(500).json({ success: false, mensaje: 'Error interno al obtener perfil del alumno.' });
    }
});

/* RUTA: PERFIL DOCENTE (LECTURA COMPLETA CON MATERIAS) */
app.get('/api/perfil_docente/:usuario_id', async (req, res) => {
    const { usuario_id } = req.params;

    if (!usuario_id || usuario_id === 'undefined' || usuario_id === 'null') {
        return res.status(400).json({ success: false, mensaje: 'Falta el parámetro usuario_id válido.', error: 'ID ausente.' });
    }
    const idUsuario = parseInt(usuario_id, 10);
    if (isNaN(idUsuario)) {
        return res.status(400).json({ success: false, mensaje: 'El ID de usuario debe ser numérico.', error: 'No es numérico.' });
    }

    try {
        const queryText = `
            SELECT id, nombre, TRIM(cedula) AS cedula, email, telefono, foto_url
            FROM usuarios
            WHERE id = $1 AND LOWER(TRIM(rol)) = 'docente'
        `;
        const result = await pool.query(queryText, [idUsuario]);

        if (result.rows.length === 0) {
            return res.status(404).json({ success: false, mensaje: 'Docente no encontrado en el sistema.', error: 'No registrado.' });
        }

        const docente = result.rows[0];
        let materiasAsignadas = [];
        
        try {
            const queryMaterias = `
                SELECT m.nombre AS materia_nombre, c.nombre AS carrera_nombre, m.semestre
                FROM materias m
                INNER JOIN carreras c ON m.carrera_id = c.id
                WHERE m.docente_id = $1
                ORDER BY m.semestre ASC, m.nombre ASC
            `;
            const resultMaterias = await pool.query(queryMaterias, [idUsuario]);
            materiasAsignadas = resultMaterias.rows;
        } catch (errMaterias) {
            console.warn('⚠️ No se pudieron adjuntar las materias al objeto del perfil:', errMaterias.message);
        }

        return res.status(200).json({
            success: true,
            id: docente.id,
            nombre: docente.nombre,
            cedula: docente.cedula ? docente.cedula.trim() : '',
            email: docente.email ? docente.email.trim() : '',
            telefono: docente.telefono ? docente.telefono.trim() : '',
            foto_url: docente.foto_url || '',
            materias: materiasAsignadas
        });

    } catch (err) {
        console.error('❌ Error en GET /api/perfil_docente/:usuario_id ->', err);
        return res.status(500).json({ success: false, mensaje: 'Error interno al cargar datos del perfil docente.' });
    }
});

/* RUTA: ACTUALIZACIÓN COMPLETA DEL PERFIL DOCENTE (POST) */
app.post('/api/perfil_docente/actualizar', upload.single('foto_perfil'), async (req, res) => {
    const { usuario_id, email, telefono, passActual, passNueva } = req.body;

    if (!usuario_id || usuario_id === 'undefined' || usuario_id === 'null') {
        return res.status(400).json({ success: false, mensaje: 'ID de usuario no válido para actualizar.', error: 'ID inválido.' });
    }

    try {
        const verifyQuery = `SELECT password FROM usuarios WHERE id = CAST($1 AS INTEGER)`;
        const verifyRes = await pool.query(verifyQuery, [usuario_id]);

        if (verifyRes.rows.length === 0) {
            return res.status(404).json({ success: false, mensaje: 'Usuario inexistente.', error: 'Inexistente.' });
        }

        let queryUpdate = `UPDATE usuarios SET email = $1, telefono = $2`;
        const queryParams = [email ? email.trim() : '', telefono ? telefono.trim() : ''];

        if (passActual && passNueva) {
            const currentHashedPass = verifyRes.rows[0].password;
            const matches = bcrypt.compareSync(passActual.toString().trim(), currentHashedPass);
            
            if (!matches) {
                return res.status(401).json({ success: false, mensaje: 'La contraseña actual ingresada es incorrecta.', error: 'Contraseña errónea.' });
            }

            const newHashedPassword = bcrypt.hashSync(passNueva.toString().trim(), 10);
            queryUpdate += `, password = $${queryParams.length + 1}`;
            queryParams.push(newHashedPassword);
        }

        if (req.file) {
            const fotoUrlRelativa = `uploads/${req.file.filename}`;
            queryUpdate += `, foto_url = $${queryParams.length + 1}`;
            queryParams.push(fotoUrlRelativa);
        }

        queryUpdate += ` WHERE id = $${queryParams.length + 1}`;
        queryParams.push(parseInt(usuario_id, 10));

        await pool.query(queryUpdate, queryParams);

        return res.status(200).json({ success: true, mensaje: 'Perfil docente actualizado de forma exitosa.', message: 'Perfil actualizado.' });

    } catch (err) {
        console.error('❌ Error al actualizar perfil docente:', err);
        return res.status(500).json({ success: false, mensaje: 'Error interno en el servidor al guardar cambios.' });
    }
});

app.get('/api/obtener_carreras_docente', async (req, res) => {
    const { usuario_id } = req.query;

    if (!usuario_id || usuario_id === 'undefined' || usuario_id === 'null') {
        return res.status(400).json({ success: false, mensaje: 'Falta el parámetro usuario_id válido.' });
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
        return res.status(200).json(result.rows);
    } catch (err) {
        console.error('❌ Error al obtener carreras del docente:', err);
        return res.status(500).json({ success: false, mensaje: 'Error interno al cargar carreras asociadas.' });
    }
});

app.get('/api/obtener_materias_por_carrera', async (req, res) => {
    const { usuario_id, carrera_id } = req.query;

    if (!usuario_id || !carrera_id || usuario_id === 'null' || carrera_id === 'null') {
        return res.status(400).json({ success: false, mensaje: 'Faltan parámetros requeridos (usuario_id o carrera_id).' });
    }

    try {
        const queryText = `
            SELECT id, nombre, semestre 
            FROM materias 
            WHERE docente_id = CAST($1 AS INTEGER) AND carrera_id = CAST($2 AS INTEGER)
            ORDER BY semestre ASC, nombre ASC
        `;
        const result = await pool.query(queryText, [usuario_id, carrera_id]);
        return res.status(200).json(result.rows);
    } catch (err) {
        console.error('❌ Error al obtener materias de la carrera:', err);
        return res.status(500).json({ success: false, mensaje: 'Error al cargar asignaturas por carrera.' });
    }
});

app.get('/api/obtener_materias_docente', async (req, res) => {
    const { usuario_id } = req.query;

    if (!usuario_id || usuario_id === 'undefined' || usuario_id === 'null') {
        return res.status(400).json({ success: false, materias: [], mensaje: 'Falta el parámetro usuario_id válido.' });
    }

    try {
        const queryText = `
            SELECT 
                m.id AS id, 
                m.nombre AS nombre, 
                m.semestre AS semestre, 
                m.clave_seguridad,
                c.nombre AS carrera_nombre
            FROM materias m
            LEFT JOIN carreras c ON m.carrera_id = c.id 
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
});

app.get('/api/obtener_alumnos_materia', async (req, res) => {
    const { materia_id } = req.query;

    if (!materia_id || materia_id === 'null' || materia_id === 'undefined') {
        return res.status(400).json({ success: false, mensaje: 'Falta el parámetro materia_id.' });
    }
    try {
        // 🌟 CONSULTA OPTIMIZADA: Quitamos c.numero_factura para eliminar el error 42703
        // Usamos COALESCE para que si no hay notas cargadas aún, devuelva 0 en vez de null
        const queryText = `
            SELECT 
                u.id AS alumno_id,
                u.cedula,
                u.nombre AS alumno_nombre,
                mat.id AS matricula_id,
                COALESCE(c.nota, 0) AS nota,
                COALESCE(c.puntos_obtenidos, 0) AS puntos_obtenidos,
                COALESCE(c.asistencia, 0) AS asistencia
            FROM usuarios u
            INNER JOIN matriculas mat ON u.id = mat.usuario_id
            INNER JOIN materias m ON mat.carrera_id = m.carrera_id
            LEFT JOIN calificaciones c ON c.matricula_id = mat.id AND c.materia_id = m.id
            WHERE m.id = CAST($1 AS INTEGER) 
              AND LOWER(TRIM(u.rol)) LIKE '%estudiante%'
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
});

/* RUTA: GUARDAR CALIFICACIONES MASIVAS (PROCESAR ACTA) */
app.post('/api/guardar_calificaciones', async (req, res) => {
    const { calificaciones } = req.body;

    if (!calificaciones || !Array.isArray(calificaciones)) {
        return res.status(400).json({ success: false, mensaje: 'El set de datos calificados no posee un formato válido.' });
    }

    let client;
    try {
        client = await pool.connect();
        await client.query('BEGIN');

        const queryUpsert = `
            INSERT INTO calificaciones (matricula_id, materia_id, tipo_examen, puntos_obtenidos, puntos_total, asistencia, nota, numero_factura)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            ON CONFLICT (matricula_id, materia_id) 
            DO UPDATE SET 
                tipo_examen = EXCLUDED.tipo_examen,
                puntos_obtenidos = EXCLUDED.puntos_obtenidos,
                puntos_total = EXCLUDED.puntos_total,
                asistencia = EXCLUDED.asistencia,
                nota = EXCLUDED.nota,
                numero_factura = EXCLUDED.numero_factura;
        `;

        for (const dataNota of calificaciones) {
            await client.query(queryUpsert, [
                dataNota.matricula_id,
                dataNota.materia_id,
                dataNota.tipo_examen,
                dataNota.puntos_obtenidos,
                dataNota.puntos_total,
                dataNota.asistencia,
                dataNota.nota,
                dataNota.numero_factura
            ]);
        }

        await client.query('COMMIT');
        return res.status(200).json({ success: true, mensaje: 'Calificaciones registradas correctamente.', message: 'Guardado exitoso.' });
    } catch (err) {
        if (client) await client.query('ROLLBACK');
        console.error('❌ Error masivo guardando actas de calificaciones:', err);
        return res.status(500).json({ success: false, mensaje: 'Fallo al almacenar de forma masiva los registros en la BD.' });
    } finally {
        if (client) client.release();
    }
});

/* RUTA: AUTENTICACIÓN (LOGIN) */
app.post('/api/login', async (req, res) => {
    const { cedula, password } = req.body;

    if (!cedula || !password) {
        return res.status(400).json({
            success: false,
            mensaje: 'Por favor, ingrese cédula y contraseña.',
            error: 'Campos vacíos.'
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
            let passwordMatches = false;

            if (storedPassword.startsWith('$2a$') || storedPassword.startsWith('$2b$')) {
                passwordMatches = bcrypt.compareSync(plainPassword, storedPassword);
            } else {
                passwordMatches = storedPassword === plainPassword;
            }

            if (passwordMatches) {
                const roleLimpio = user.rol ? user.rol.toLowerCase().trim() : 'estudiante';

                if (!(storedPassword.startsWith('$2a$') || storedPassword.startsWith('$2b$'))) {
                    const hashed = bcrypt.hashSync(plainPassword, 10);
                    await pool.query('UPDATE usuarios SET password = $1 WHERE id = CAST($2 AS INTEGER)', [hashed, user.id]);
                } 
                return res.status(200).json({
                    success: true,
                    user_id: user.id,
                    mensaje: '¡Inicio de sesión exitoso!',
                    message: '¡Inicio de sesión exitoso!',
                    id: user.id,
                    role: roleLimpio,
                    nombre: user.nombre,
                    carrera: 'Seleccionar Carrera'
                });
            } else {
                return res.status(401).json({
                    success: false,
                    mensaje: 'Contraseña incorrecta. Intente de nuevo.',
                    error: 'Contraseña errónea.'
                });
            }
        } else {
            return res.status(404).json({
                success: false,
                mensaje: 'El usuario no existe en el sistema.',
                error: 'Usuario no registrado.'
            });
        }

    } catch (err) {
        console.error('Error en el servidor durante el login:', err);
        return res.status(500).json({
            success: false,
            mensaje: 'Error interno del servidor. Conexión fallida.',
            error: 'Error interno del servidor.'
        });
    }
});

/* RUTA: OBTENER PANEL DE EVALUACIONES (TAREAS) */
app.get('/api/obtener_panel_docente', async (req, res) => {
    const { materia_id } = req.query;

    if (!materia_id || materia_id === 'undefined' || materia_id === 'null') {
        return res.status(400).json({ success: false, mensaje: 'Falta el parámetro materia_id válido.', error: 'ID inválido.' });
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
                (SELECT COUNT(*) FROM entregas WHERE tarea_id = t.id) AS entregados,
                (SELECT COUNT(*) FROM entregas WHERE tarea_id = t.id AND calificado = true) AS calificados
            FROM tareas t
            WHERE t.materia_id = CAST($1 AS INTEGER)
            ORDER BY t.fecha ASC
        `;
        const result = await pool.query(queryText, [materia_id]);
        return res.status(200).json(result.rows);
    } catch (err) {
        console.error('Error al obtener el panel de tareas:', err);
        return res.status(500).json({ success: false, mensaje: 'Error al cargar las evaluaciones de la materia.' });
    }
});

/* RUTA: CREAR NUEVA TAREA */
app.post('/api/guardar_nueva_tarea', async (req, res) => {
    const { materia_id, usuario_id, titulo, descripcion, fecha, hora, formats, visibilidad } = req.body;

    if (!materia_id || !titulo || !fecha || !hora) {
        return res.status(400).json({ error: 'Campos obligatorios incompletos.', success: false });
    }

    const validUsuarioId = (usuario_id && usuario_id !== 'null' && usuario_id !== 'undefined') ? parseInt(usuario_id, 10) : null;

    try {
        const queryText = `
            INSERT INTO tareas (materia_id, usuario_id, titulo, descripcion, fecha, hora, formatos, visibilidad)
            VALUES (CAST($1 AS INTEGER), CAST($2 AS INTEGER), $3, $4, CAST($5 AS DATE), CAST($6 AS TIME), $7, $8)
        `;
        const values = [
            parseInt(materia_id, 10),
            validUsuarioId,
            titulo.trim(),
            descripcion ? descripcion.trim() : '',
            fecha,
            hora,
            formats || 'PDF,DOCX',
            visibilidad || 'visible'
        ];
        await pool.query(queryText, values);
        return res.status(200).json({ success: true, message: 'Tarea creada con éxito.', mensaje: 'Creada con éxito.' });
    } catch (error) {
        console.error('Error al insertar nueva tarea:', error);
        return res.status(500).json({ error: 'Error interno al guardar la tarea.', success: false });
    }
});

/*  RUTA: OBTENER TODAS LAS CARRERAS */
app.get('/api/carreras', async (req, res) => {
    try {
        const queryText = `SELECT id, nombre FROM carreras ORDER BY nombre ASC`;
        const result = await pool.query(queryText);
        return res.status(200).json(result.rows);
    } catch (err) {
        console.error('❌ Error al obtener carreras:', err);
        return res.status(500).json({ success: false, mensaje: 'Error al cargar carreras.' });
    }
});

/* RUTA: OBTENER TODAS LAS MATERIAS (CON SU CARRERA ASOCIADA) */
app.get('/api/materias', async (req, res) => {
    try {
        const queryText = `
            SELECT m.id, m.nombre, m.semestre, c.nombre AS carrera_nombre 
            FROM materias m
            INNER JOIN carreras c ON m.carrera_id = c.id
            ORDER BY c.nombre ASC, m.semestre ASC, m.nombre ASC
        `;
        const result = await pool.query(queryText);
        return res.status(200).json(result.rows);
    } catch (err) {
        console.error('❌ Error al obtener el catálogo de materias:', err);
        return res.status(500).json({ success: false, mensaje: 'Error al cargar materias.' });
    }
});

/* RUTA ALIAS: /api/lista_materias */
app.get('/api/lista_materias', async (req, res) => {
    try {
        const queryText = `
            SELECT m.id, m.nombre, m.semestre, c.nombre AS carrera_nombre 
            FROM materias m
            INNER JOIN carreras c ON m.carrera_id = c.id
            ORDER BY c.nombre ASC, m.semestre ASC, m.nombre ASC
        `;
        const result = await pool.query(queryText);
        return res.status(200).json(result.rows);
    } catch (err) {
        console.error('❌ Error en alias lista_materias:', err);
        return res.status(500).json({ success: false, mensaje: 'Error al cargar materias.' });
    }
});

/*RUTA: CONTADORES ESTADÍSTICOS (PARA EL DASHBOARD) */
app.get('/api/contadores', async (req, res) => {
    try {
        // 1. Total general de usuarios registrados
        const usuariosRes = await pool.query('SELECT COUNT(*) FROM usuarios;');
        
        // 2. Total de alumnos registrados en el sistema
        const alumnosRes = await pool.query(`
            SELECT COUNT(*) FROM usuarios 
            WHERE LOWER(TRIM(rol)) IN ('estudiante', 'alumno');
        `);
        
        // 3. Total de docentes registrados
        const docentesRes = await pool.query(`
            SELECT COUNT(*) FROM usuarios 
            WHERE LOWER(TRIM(rol)) IN ('docente', 'profesor');
        `);
        
        // 4. Total de matrículas activas (Normalizando el estado de la tabla con UPPER)
        const matriculasRes = await pool.query(`
            SELECT COUNT(*) FROM matriculas 
            WHERE UPPER(TRIM(estado)) = 'ACTIVO';
        `);

        return res.json({
            usuarios: Number(usuariosRes.rows[0].count || 0),
            alumnos: Number(alumnosRes.rows[0].count || 0),
            docentes: Number(docentesRes.rows[0].count || 0),
            matriculas: Number(matriculasRes.rows[0].count || 0)
        });
    } catch (err) {
        console.error('❌ Error crítico en la base de datos al obtener contadores:', err.message);
        return res.status(500).json({ success: false, mensaje: 'No se pudieron cargar los contadores.' });
    }
});

/* MIDDLEWARE GLOBAL DE ERRORES (MANEJO DE MULTER E IMÁGENES) */
app.use((err, req, res, _next) => {
    console.error('Error no controlado:', err);
    const isUploadError = err instanceof multer.MulterError || err.message === 'Formato de imagen no permitido.';
    res.status(isUploadError ? 400 : 500).json({
        success: false,
        mensaje: isUploadError ? err.message : 'Error interno del servidor.'
    });
});

/* NUEVA RUTA: ACTUALIZAR VISIBILIDAD DE TAREA (AL ALTERNAR EL OJITO) */
app.post('/api/actualizar_visibilidad_tarea', async (req, res) => {
    // Recibe los datos exactos que le envía el frontend
    const { tarea_id, visibilidad } = req.body;

    if (!tarea_id || !visibilidad) {
        return res.status(400).json({ 
            success: false, 
            error: 'Campos obligatorios incompletos (tarea_id o visibilidad).' 
        });
    }

    try {
        // Ejecuta el UPDATE directamente usando el ID único de la tarea
        const queryText = `
            UPDATE tareas 
            SET visibilidad = $1 
            WHERE id = CAST($2 AS INTEGER)
            RETURNING id, visibilidad;
        `;
        
        const resultado = await pool.query(queryText, [visibilidad, parseInt(tarea_id, 10)]);

        // Si por alguna razón la tarea no existe en la base de datos
        if (resultado.rows.length === 0) {
            return res.status(404).json({ 
                success: false, 
                error: 'No se encontró la tarea especificada.' 
            });
        }

        // ¡Éxito! Le respondemos al frontend que todo salió perfecto
        return res.status(200).json({ 
            success: true, 
            mensaje: 'Visibilidad actualizada con éxito.',
            visibilidad: resultado.rows[0].visibilidad 
        });

    } catch (error) {
        console.error('Error crítico en el backend al cambiar visibilidad:', error);
        return res.status(500).json({ 
            success: false, 
            error: 'Error interno del servidor al procesar el cambio.' 
        });
    }
});

/* RUTA DEFINITIVA: GUARDAR ENTREGA DE TRABAJOS DE ALUMNOS */
app.post('/api/guardar_entrega_alumno', uploadEntrega.single('archivo_guia'), async (req, res) => {
    const { tarea_id, usuario_id, comentario } = req.body;
    const archivo = req.file;

    if (!tarea_id || !usuario_id || !archivo) {
        return res.status(400).json({ 
            success: false, 
            error: 'Faltan datos obligatorios o el archivo no se cargó correctamente.' 
        });
    }

    try {
        // Insertamos usando la estructura exacta de tu base de datos
        // Seteamos 'calificado' en false por defecto ya que es una entrega nueva
        const queryText = `
            INSERT INTO entregas (tarea_id, usuario_id, calificado, fecha_entrega, archivo_ruta)
            VALUES (CAST($1 AS INTEGER), CAST($2 AS INTEGER), false, NOW(), $3)
            RETURNING id;
        `;
        
        const valores = [
            parseInt(tarea_id, 10),
            parseInt(usuario_id, 10),
            archivo.filename // El nombre único del archivo guardado en la carpeta /legacy/uploads/
        ];

        await pool.query(queryText, valores);

        return res.status(200).json({ 
            success: true, 
            mensaje: '¡Entrega registrada y guardada con éxito!' 
        });

    } catch (error) {
        console.error('Error al registrar la entrega en la base de datos:', error);
        return res.status(500).json({ 
            success: false, 
            error: 'Error interno en el servidor al guardar la entrega.' 
        });
    }
});

/*  RUTA ADAPTADA COMPATIBLE CON TU TABLA ENTREGAS REAL */
app.get('/api/obtener_entregas_tarea', async (req, res) => {
    const { tarea_id } = req.query;

    if (!tarea_id || tarea_id === 'null' || tarea_id === 'undefined') {
        return res.status(400).json({ success: false, mensaje: 'El parámetro tarea_id es obligatorio.' });
    }

    try {
        // Usamos exactamente tus columnas reales y traemos el nombre desde usuarios
        const queryText = `
            SELECT 
                e.id, 
                e.tarea_id, 
                e.usuario_id, 
                e.calificado, 
                TO_CHAR(e.fecha_entrega, 'DD/MM/YYYY HH24:MI') as fecha_entrega, 
                e.archivo_ruta,
                u.nombre AS alumno_nombre
            FROM entregas e
            JOIN usuarios u ON e.usuario_id = u.id
            WHERE e.tarea_id = CAST($1 AS INTEGER)
            ORDER BY e.fecha_entrega DESC;
        `;
        
        const resultado = await pool.query(queryText, [parseInt(tarea_id, 10)]);
        return res.status(200).json(resultado.rows);

    } catch (error) {
        console.error('❌ Error en la consulta de entregas:', error.message);
        return res.status(500).json({ success: false, mensaje: 'Error interno del servidor.' });
    }
});

/* RUTA COMPATIBLE REVISADA: MARCAR ENTREGAS COMO REVISADAS */
app.post('/api/corregir_entrega', async (req, res) => {
    // Recibimos solo el entrega_id, ya que la tabla no almacena notas diarias
    const { entrega_id } = req.body;

    if (!entrega_id) {
        return res.status(400).json({ success: false, error: 'Falta el identificador de la entrega.' });
    }

    try {
        // Ejecutamos el UPDATE usando únicamente tus columnas reales
        const queryText = `
            UPDATE entregas 
            SET calificado = true
            WHERE id = CAST($1 AS INTEGER)
            RETURNING id;
        `;
        
        const resultado = await pool.query(queryText, [parseInt(entrega_id, 10)]);

        if (resultado.rows.length === 0) {
            return res.status(404).json({ success: false, error: 'No se encontró la entrega especificada.' });
        }

        return res.status(200).json({ success: true, mensaje: 'Entrega verificada y marcada como revisada.' });

    } catch (error) {
        console.error('❌ Error real al actualizar el estado de la entrega:', error.message);
        return res.status(500).json({ success: false, error: 'Error interno al guardar los cambios.' });
    }
});

/* NUEVO: ENDPOINT PARA EL PANEL DE ADMINISTRACIÓN DE ESTUDIANTES */
app.get('/api/admin/obtener_estudiantes', async (req, res) => {
    try {
        // Consultamos los usuarios que tienen rol 'estudiante'
        // y traemos su información académica unificada desde matriculas y estudiantes
        const queryText = `
            SELECT 
                u.id,
                u.cedula,
                u.nombre,
                COALESCE(c.nombre, 'No Asignada') AS carrera,
                CASE 
                    WHEN LOWER(TRIM(m.estado)) = 'activo' THEN 'ACTIVO' -- 👈 Solucionado: ignora mayúsculas/minúsculas
                    ELSE 'INACTIVO'
                END AS estado,
                CASE 
                    WHEN m.semestre IS NOT NULL THEN m.semestre || '° Semestre' -- 👈 Solucionado: Lee el semestre real
                    ELSE 'No asignado'
                END AS anio_semestre
            FROM usuarios u
            LEFT JOIN estudiantes e ON u.id = e.usuario_id
            LEFT JOIN matriculas m ON u.id = m.usuario_id
            LEFT JOIN carreras c ON m.carrera_id = c.id
            WHERE LOWER(TRIM(u.rol)) IN ('estudiante', 'alumno')
            ORDER BY u.nombre ASC;
        `;
        
        const resultado = await pool.query(queryText);
        return res.status(200).json(resultado.rows);

    } catch (error) {
        console.error('❌ Error en el backend al obtener lista de estudiantes:', error.message);
        return res.status(500).json({ success: false, mensaje: 'Error interno del servidor.' });
    }
});

/* NUEVO: ENDPOINT PARA CREAR/GUARDAR MATRÍCULA DE ESTUDIANTE (POST) */
app.post('/api/admin/registrar_estudiante', async (req, res) => {
    const { cedula, nombre, carrera_id, estado } = req.body;

    if (!cedula || !nombre) {
        return res.status(400).json({ success: false, mensaje: 'Cédula y Nombre son obligatorios.' });
    }

    let client;
    try {
        client = await pool.connect();
        await client.query('BEGIN');

        // 1. Verificar si ya existe el usuario por cédula
        let userRes = await client.query('SELECT id FROM usuarios WHERE TRIM(cedula) = $1', [cedula.toString().trim()]);
        let usuarioId;

        if (userRes.rows.length > 0) {
            usuarioId = userRes.rows[0].id;
        } else {
            // Si no existe, lo creamos con una contraseña genérica (su propia cédula)
            const insertUser = `
                INSERT INTO usuarios (nombre, cedula, email, password, rol)
                VALUES ($1, $2, $3, $4, 'estudiante') RETURNING id
            `;
            const passGenerica = cedula.toString().trim(); // Se puede encriptar con bcrypt si usás tu librería
            const mailGenerico = `${cedula}@ifdsantaclara.edu.py`;
            const newUserRes = await client.query(insertUser, [nombre.trim(), cedula.toString().trim(), mailGenerico, passGenerica]);
            usuarioId = newUserRes.rows[0].id;
        }

        // 2. Insertar o actualizar en la tabla estudiantes
        await client.query(`
            INSERT INTO estudiantes (usuario_id, carrera_id)
            VALUES ($1, $2)
            ON CONFLICT (usuario_id) DO UPDATE SET carrera_id = EXCLUDED.carrera_id
        `, [usuarioId, carrera_id ? parseInt(carrera_id, 10) : null]);

        // 3. Insertar o actualizar en la tabla matriculas
        if (carrera_id) {
            await client.query(`
                INSERT INTO matriculas (usuario_id, carrera_id, estado)
                VALUES ($1, $2, $3)
                ON CONFLICT (usuario_id, carrera_id) DO UPDATE SET estado = EXCLUDED.estado
            `, [usuarioId, parseInt(carrera_id, 10), estado.toLowerCase().trim()]);
        }

        await client.query('COMMIT');
        return res.status(201).json({ success: true, mensaje: 'Estudiante matriculado con éxito.' });

    } catch (error) {
        if (client) await client.query('ROLLBACK');
        console.error('❌ Error al registrar matrícula:', error.message);
        return res.status(500).json({ success: false, mensaje: 'Error interno al guardar.' });
    } finally {
        if (client) client.release();
    }
});

/* ENDPOINT PARA ELIMINAR/ANULAR MATRÍCULA (DELETE) */
app.delete('/api/admin/eliminar_estudiante/:id', async (req, res) => {
    const usuarioId = req.params.id;

    try {
        // desactivamos o removemos su matrícula activa para que ya no figure en la lista académica.
        await pool.query('DELETE FROM matriculas WHERE usuario_id = CAST($1 AS INTEGER)', [usuarioId]);
        await pool.query('DELETE FROM estudiantes WHERE usuario_id = CAST($1 AS INTEGER)', [usuarioId]);
        
        return res.status(200).json({ success: true, mensaje: 'Matrícula eliminada correctamente.' });
    } catch (error) {
        console.error('❌ Error al eliminar matrícula:', error.message);
        return res.status(500).json({ success: false, mensaje: 'No se pudo eliminar la matrícula.' });
    }
});

/* NUEVO: ENDPOINT PARA OBTENER LAS CARRERAS ACTIVAS PARA EL SELECT */
app.get('/api/admin/obtener_carreras', async (req, res) => {
    try {
        const resultado = await pool.query('SELECT id, nombre FROM carreras ORDER BY nombre ASC');
        return res.status(200).json(resultado.rows);
    } catch (error) {
        console.error('❌ Error al obtener carreras de la BD:', error.message);
        return res.status(500).json({ success: false, mensaje: 'Error al cargar carreras.' });
    }
});

// 1. OBTENER GRILLA COMPLETA RELACIONAL
app.get('/api/admin/obtener_cursos', async (req, res) => {
    try {
        const queryText = `
            SELECT 
                m.id,
                m.nombre AS materia,
                m.carrera_id,
                m.docente_id, 
                c.nombre AS carrera,
                u.nombre AS profesor, 
                m.semestre,
                m.dia_semana,
                m.bloque_hora
            FROM materias m
            LEFT JOIN carreras c ON m.carrera_id = c.id
            LEFT JOIN usuarios u ON m.docente_id = u.id 
            ORDER BY m.id DESC;
        `;
        const resultado = await pool.query(queryText);
        return res.json(resultado.rows);
    } catch (error) {
        console.error('❌ Error al mapear la grilla de cursos:', error.message);
        return res.status(500).json({ error: 'Fallo al recuperar registros de la BD.' });
    }
});

// 2. REGISTRAR NUEVA MATERIA / CURSO (POST)
app.post('/api/admin/registrar_curso', async (req, res) => {
    const { materia, carrera_id, docente_id, semestre, dia_semana, bloque_hora, clave_seguridad } = req.body; 
    try {
    
        const queryText = `
            INSERT INTO materias (nombre, carrera_id, docente_id, semestre, dia_semana, bloque_hora, clave_seguridad)
            VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id;
        `;
        await pool.query(queryText, [
            materia,
            carrera_id ? parseInt(carrera_id, 10) : null,
            docente_id ? parseInt(docente_id, 10) : null,
            semestre,
            dia_semana || null,
            bloque_hora || null,
            clave_seguridad ? clave_seguridad.trim() : null // 3. Pasamos el valor sanitizado
        ]);
        return res.sendStatus(201);
    } catch (error) {
        console.error('❌ Error en inserción de materia:', error.message);
        return res.status(500).json({ error: 'Error al intentar guardar el registro.' });
    }
});

// ENDPOINT: ACTUALIZAR CLAVE DE SEGURIDAD DE UNA MATERIA (MÓDULO DOCENTE)
app.post('/api/actualizar_clave_materia', async (req, res) => {
    const { materia_id, clave_seguridad } = req.body;

    // Validaciones iniciales
    if (!materia_id || !clave_seguridad) {
        return res.status(400).json({ error: 'Faltan parámetros obligatorios (materia_id o clave_seguridad).' });
    }

    try {
        const queryText = `
            UPDATE materias 
            SET clave_seguridad = $1 
            WHERE id = CAST($2 AS INTEGER)
            RETURNING id, nombre, clave_seguridad;
        `;
        
        const resultado = await pool.query(queryText, [clave_seguridad.trim(), parseInt(materia_id, 10)]);

        if (resultado.rowCount === 0) {
            return res.status(404).json({ error: 'No se encontró la materia especificada.' });
        }

        console.log(`🔑 Clave actualizada con éxito para la materia ID ${materia_id}: "${clave_seguridad}"`);
        return res.status(200).json({ 
            success: true, 
            message: 'Clave de seguridad actualizada correctamente.',
            materia: resultado.rows[0]
        });

    } catch (error) {
        console.error('❌ Error crítico al actualizar clave_seguridad en tabla materias:', error.message);
        return res.status(500).json({ error: 'Error interno del servidor al procesar la actualización.' });
    }
});

// 3. ACTUALIZAR ASIGNACIÓN COMPLETA (PUT)
app.put('/api/admin/actualizar_curso/:id', async (req, res) => {
    const { id } = req.params;
    const { materia, carrera_id, docente_id, semestre, dia_semana, bloque_hora } = req.body;
    try {
        const queryText = `
            UPDATE materias 
            SET nombre = $1, carrera_id = $2, docente_id = $3, semestre = $4, dia_semana = $5, bloque_hora = $6
            WHERE id = CAST($7 AS INTEGER);
        `;
        await pool.query(queryText, [
            materia,
            carrera_id ? parseInt(carrera_id, 10) : null,
            docente_id ? parseInt(docente_id, 10) : null,
            semestre,
            dia_semana || null,
            bloque_hora || null,
            id
        ]);
        return res.sendStatus(200);
    } catch (error) {
        console.error('❌ Error al actualizar materia:', error.message);
        return res.status(500).json({ error: 'Error al actualizar base de datos.' });
    }
});

// 4. ACTUALIZAR ÚNICAMENTE DÍA Y HORA DESDE LA PLANIFICACIÓN (PUT)
app.put('/api/admin/actualizar_curso_horario/:id', async (req, res) => {
    const { id } = req.params;
    const { dia_semana, bloque_hora } = req.body;
    try {
        const queryText = `
            UPDATE materias 
            SET dia_semana = $1, bloque_hora = $2 
            WHERE id = CAST($3 AS INTEGER);
        `;
        await pool.query(queryText, [dia_semana || null, bloque_hora || null, id]);
        return res.sendStatus(200);
    } catch (error) {
        console.error('❌ Error al actualizar horario de la materia:', error.message);
        return res.status(500).json({ error: 'Error al actualizar el bloque horario.' });
    }
});

// 5. ELIMINAR ASIGNACIÓN (DELETE)
app.delete('/api/admin/eliminar_curso/:id', async (req, res) => {
    try {
        await pool.query('DELETE FROM materias WHERE id = CAST($1 AS INTEGER)', [parseInt(req.params.id, 10)]);
        return res.sendStatus(200);
    } catch (error) {
        return res.status(500).json({ error: error.message });
    }
});

// 6. OBTENER DOCENTES PARA COMBOBOX
app.get('/api/admin/obtener_docentes', async (req, res) => {
    try {
        const queryText = `
            SELECT id, nombre 
            FROM usuarios 
            WHERE rol ILIKE '%docente%' 
               OR rol ILIKE '%profesor%' 
               OR rol ILIKE '%coordinador%'
            ORDER BY nombre ASC;
        `;
        const resultado = await pool.query(queryText);
        return res.json(resultado.rows);
    } catch (error) {
        return res.status(500).json({ error: error.message });
    }
});

// 7. OBTENER CARRERAS PARA COMBOBOX
app.get('/api/admin/obtener_carreras', async (req, res) => {
    try {
        const resultado = await pool.query("SELECT id, nombre FROM carreras ORDER BY nombre ASC;");
        return res.json(resultado.rows);
    } catch (error) {
        return res.status(500).json({ error: error.message });
    }
});

/* MÓDULO DE CONTROL: REGISTRO DE MATRICULACIONES DE ALUMNOS */

// 1. OBTENER LISTADO DE MATRICULADOS EN TIEMPO REAL (CON CARRERA)
app.get('/api/admin/obtener_matriculas', async (req, res) => {
    try {
        const queryText = `
            SELECT 
                m.id,
                u.nombre AS estudiante,
                c.nombre AS carrera,
                TO_CHAR(m.fecha_matricula, 'DD/MM/YYYY') AS fecha,
                m.estado
            FROM matriculas m
            JOIN usuarios u ON m.usuario_id = u.id
            LEFT JOIN carreras c ON m.carrera_id = c.id
            ORDER BY m.id DESC;
        `;
        const resultado = await pool.query(queryText);
        return res.json(resultado.rows);
    } catch (error) {
        console.error('❌ Error al obtener matriculaciones:', error.message);
        return res.status(500).json({ error: 'Error interno del servidor.' });
    }
});

// ENDPOINT HÍBRIDO UNIFICADO: REGISTRAR MATRÍCULA (Para Alumno y Admin)

app.post('/api/admin/registrar_matricula', async (req, res) => {
    // Alumno envía: usuario_id, carrera_id, llave_acceso (que es la clave de la materia)
    // Admin envía: usuario_id, carrera_id, semestre
    const { usuario_id, carrera_id, llave_acceso, semestre } = req.body;

    if (!usuario_id || !carrera_id) {
        return res.status(400).json({ success: false, error: 'Faltan parámetros obligatorios: usuario_id o carrera_id.' });
    }

    try {
        
        if (llave_acceso !== undefined && llave_acceso !== null && llave_acceso !== "") {
            
            // 1. BUSCAMOS EN LA TABLA MATERIAS (Donde sí existe la columna clave_seguridad)
            // Buscamos una materia que coincida con esa clave de seguridad
            const materiaQuery = `SELECT id, clave_seguridad, semestre FROM materias WHERE clave_seguridad = $1`;
            const materiaResult = await pool.query(materiaQuery, [llave_acceso.trim()]);

            if (materiaResult.rows.length === 0) {
                return res.status(400).json({ success: false, error: 'La clave de acceso introducida no pertenece a ninguna materia activa.' });
            }

            const materiaEncontrada = materiaResult.rows[0];
            const materia_id = materiaEncontrada.id;
            const semestreMateria = materiaEncontrada.semestre || '1';

            // 2. Verificar si el alumno ya está matriculado en esa materia específica
            const verificarMatriculaQuery = `
                SELECT id FROM matriculas 
                WHERE usuario_id = CAST($1 AS INTEGER) 
                  AND materia_id = CAST($2 AS INTEGER)
            `;
            const existeMatricula = await pool.query(verificarMatriculaQuery, [usuario_id, materia_id]);

            if (existeMatricula.rows.length > 0) {
                return res.status(400).json({ success: false, error: 'Ya estás matriculado en esta materia.' });
            }

            // 3. Insertar matrícula del alumno vinculando la MATERIA encontrada
            const insertarAlumnoQuery = `
                INSERT INTO matriculas (usuario_id, carrera_id, materia_id, semestre, estado)
                VALUES (CAST($1 AS INTEGER), CAST($2 AS INTEGER), CAST($3 AS INTEGER), $4, 'activo');
            `;
            await pool.query(insertarAlumnoQuery, [usuario_id, carrera_id, materia_id, semestreMateria]);
            
            return res.status(201).json({ success: true, message: '¡Te has matriculado a la materia exitosamente!' });
        } 
        
        // -----------------------------------------------------------------
        // CASO B: Es el Administrador desde admin_pagos.js (Inscripción Directa por Carrera)
        // -----------------------------------------------------------------
        else {
            // 1. Verificar duplicados globales por Carrera y Semestre (materia_id es NULL para el Admin)
            const verificarGlobalQuery = `
                SELECT id FROM matriculas 
                WHERE usuario_id = CAST($1 AS INTEGER) 
                  AND carrera_id = CAST($2 AS INTEGER) 
                  AND semestre = $3
                  AND materia_id IS NULL
            `;
            const existeGlobal = await pool.query(verificarGlobalQuery, [
                usuario_id, 
                parseInt(carrera_id, 10), 
                semestre || '1'
            ]);

            if (existeGlobal.rows.length > 0) {
                return res.status(400).json({ error: 'El estudiante ya se encuentra matriculado en esta carrera y semestre.' });
            }

            // 2. Insertar matrícula institucional del Admin (materia_id queda en NULL)
            const insertarGlobalQuery = `
                INSERT INTO matriculas (usuario_id, carrera_id, materia_id, semestre, estado)
                VALUES (CAST($1 AS INTEGER), CAST($2 AS INTEGER), null, $3, 'activo');
            `;
            await pool.query(insertarGlobalQuery, [
                usuario_id, 
                parseInt(carrera_id, 10), 
                semestre || '1'
            ]);
            
            return res.sendStatus(201);
        }

    } catch (error) {
        console.error('❌ Error crítico en proceso de matriculación unificado:', error.message);
        return res.status(500).json({ success: false, error: 'Error interno al procesar el registro.' });
    }
});

// 3. DAR DE BAJA O REMOVER REGISTRO (DELETE)
app.delete('/api/admin/eliminar_matricula/:id', async (req, res) => {
    const { id } = req.params;
    try {
        await pool.query('DELETE FROM materias WHERE id = CAST($1 AS INTEGER)', [parseInt(id, 10)]); // Cambiado a tabla matriculas de forma lógica:
        await pool.query('DELETE FROM matriculas WHERE id = CAST($1 AS INTEGER)', [parseInt(id, 10)]);
        return res.sendStatus(200);
    } catch (error) {
        return res.status(500).json({ error: error.message });
    }
});

// 4. AUXILIAR: OBTENER ALUMNOS COMPLETO
app.get('/api/admin/obtener_estudiantes_completo', async (req, res) => {
    try {
        const queryText = `
            SELECT id, nombre 
            FROM usuarios 
            WHERE rol ILIKE '%estudiante%' OR rol ILIKE '%alumno%'
            ORDER BY nombre ASC;
        `;
        const resultado = await pool.query(queryText);
        return res.json(resultado.rows);
    } catch (error) {
        return res.status(500).json({ error: error.message });
    }
});

// INICIALIZACIÓN DEL SERVIDOR

app.listen(PORT, () => {
    console.log(`🚀 Servidor corriendo de forma íntegra en http://localhost:${PORT}`);
});