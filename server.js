import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import pg from 'pg';
import path from 'path';
import fs from 'fs';
import multer from 'multer';
import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'url';

const { Pool } = pg;

// 📐 1. CONFIGURACIÓN CORRECTA DE RUTAS ABSOLUTAS PARA ES MODULES
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// 🚀 2. INICIALIZAR EXPRESS Y POSTGRESQL PRIMERO (Evita errores de "cannot access before initialization")
const app = express();
const PORT = Number(process.env.PORT) || 3000;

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

// 📁 3. GESTIÓN Y ASEGURAMIENTO DE CARPETAS FÍSICAS
// Carpeta exclusiva para tareas de alumnos (PDF, Word, etc.)
const dirEntregas = path.resolve(__dirname, 'uploads/entregas');
if (!fs.existsSync(dirEntregas)) {
    fs.mkdirSync(dirEntregas, { recursive: true });
    console.log('📁 Carpeta "uploads/entregas" creada correctamente para las tareas.');
}

// Directorio legacy para imágenes de perfil, etc.
const uploadsDir = path.resolve('legacy/uploads');
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
}

// 📦 4. CONFIGURACIONES DE MULTER (MIDDLEWARES DE ALMACENAMIENTO)
// Multer 1: Exclusivo para Tareas
const storageTareas = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, dirEntregas);
    },
    filename: (req, file, cb) => {
        const unicoSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        const ext = path.extname(file.originalname);
        cb(null, `${unicoSuffix}${ext}`);
    }
});
const uploadTarea = multer({
    storage: storageTareas,
    limits: { fileSize: 15 * 1024 * 1024 } 
});

// Multer 2: Exclusivo para Imágenes Legacy
const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadsDir),
    filename: (req, file, cb) => {
        const extensions = {
            'image/jpeg': '.jpg',
            'image/png': '.png',
            'image/webp': '.webp'
        };
        const ext = extensions[file.mimetype] || '.jpg';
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

// 🌐 5. MIDDLEWARES GLOBALES Y CARPETAS ESTÁTICAS
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true })); 

// Servir carpetas estáticas para acceso desde el navegador
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use('/legacy/uploads', express.static(uploadsDir));
app.use(express.static(path.resolve('legacy')));

// 📌 6. RUTAS BÁSICAS DE INICIO Y SALUD DEL SISTEMA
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

app.post('/api/alumno/acceso_materia', async (req, res) => {
    const { usuario_id, materia_id, clave_seguridad } = req.body;

    if (!materia_id || !clave_seguridad) {
        return res.status(400).json({ success: false, error: 'Código requerido.' });
    }

    try {
        const queryText = 'SELECT clave_seguridad FROM materias WHERE id = CAST($1 AS INTEGER)';
        const result = await pool.query(queryText, [parseInt(materia_id, 10)]);

        if (result.rowCount === 0) {
            return res.status(404).json({ success: false, error: 'La asignatura no existe.' });
        }

        const claveReal = result.rows[0].clave_seguridad;

        if (clave_seguridad.trim().toUpperCase() === (claveReal ? claveReal.trim().toUpperCase() : '')) {
            
            // 🔓 Guardamos de forma permanente en la tabla breve materia_vinculada
            const insertInscripcion = `
                INSERT INTO materia_vinculada (usuario_id, materia_id)
                VALUES (CAST($1 AS INTEGER), CAST($2 AS INTEGER))
                ON CONFLICT (usuario_id, materia_id) DO NOTHING;
            `;
            await pool.query(insertInscripcion, [parseInt(usuario_id, 10), parseInt(materia_id, 10)]);

            return res.status(200).json({ 
                success: true, 
                message: '🔓 ¡Te has unido al aula virtual con éxito!' 
            });
        } else {
            return res.status(401).json({ success: false, error: 'El código de asignatura ingresado es incorrecto.' });
        }

    } catch (error) {
        console.error('❌ Error en el proceso de inscripción:', error.message);
        return res.status(500).json({ success: false, error: 'Error interno en el servidor.' });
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

// 1. ENDPOINT PARA LEER LOS ALUMNOS (Usa materia_vinculada de forma segura)
app.get('/api/admin/calificaciones_materia', async (req, res) => {
    try {
        const { materia_id, tipo_examen } = req.query; 

        if (!materia_id) {
            return res.status(400).json({ error: "Falta el parámetro materia_id" });
        }

        const examenFiltrar = tipo_examen || 'EXAMEN';

        const queryText = `
            SELECT 
                m.id AS matricula_id,
                u.cedula,
                u.nombre AS estudiante_nombre,
                COALESCE(m.estado, 'ACTIVO') AS estado_alumno,
                COALESCE(c.puntos_obtenidos, 0) AS puntos_obtenidos,
                COALESCE(c.total_puntos, 40) AS total_puntos,
                COALESCE(c.nota, 1) AS nota,
                $2 AS tipo_examen
            FROM materia_vinculada mv
            INNER JOIN usuarios u ON mv.usuario_id = u.id
            INNER JOIN matriculas m ON u.id = m.usuario_id
            LEFT JOIN calificaciones c ON m.id = c.matricula_id 
                AND c.materia_id = mv.materia_id
                AND c.tipo_examen = $2
            WHERE mv.materia_id = CAST($1 AS INTEGER)
            ORDER BY u.nombre ASC;
        `;

        const resultado = await pool.query(queryText, [parseInt(materia_id, 10), examenFiltrar]);
        
        console.log(`📋 Alumnos encontrados para mostrar: ${resultado.rows.length}`);
        return res.json(resultado.rows);

    } catch (error) {
        console.error('❌ Error al estirar datos de calificaciones:', error);
        return res.status(500).json({ error: 'Error interno al procesar las calificaciones' });
    }
});

// 2. ENDPOINT PARA GUARDAR CALIFICACIONES (SELECT + INSERT/UPDATE sin romper)
app.post('/api/admin/guardar_calificaciones', async (req, res) => {
    try {
        const { calificaciones } = req.body; 

        if (!calificaciones || !Array.isArray(calificaciones)) {
            return res.status(400).json({ error: "Datos de calificaciones inválidos" });
        }

        for (const calif of calificaciones) {
            const matricula_id = parseInt(calif.matricula_id, 10);
            const materia_id = parseInt(calif.materia_id, 10);
            const tipo_examen = calif.tipo_examen || 'EXAMEN PARCIAL';
            const puntos_obtenidos = parseFloat(calif.puntos_obtenidos) || 0;
            const total_puntos = parseInt(calif.total_puntos, 10) || 40; 
            const asistencia = calif.asistencia || 'Presente';
            const nota = parseFloat(calif.nota) || 1.0;

            if (isNaN(matricula_id) || isNaN(materia_id)) {
                console.error("⚠️ Datos inválidos en una fila:", calif);
                continue; 
            }

            // 1. Verificar si ya existe la calificación
            const checkQuery = `
                SELECT id FROM calificaciones 
                WHERE matricula_id = $1 AND materia_id = $2 AND tipo_examen = $3;
            `;
            const existeReg = await pool.query(checkQuery, [matricula_id, materia_id, tipo_examen]);

            if (existeReg.rows.length > 0) {
                // 2. UPDATE explícito mapeado uno a uno
                const updateQuery = `
                    UPDATE calificaciones 
                    SET puntos_obtenidos = $1, 
                        total_puntos = $2, 
                        asistencia = $3, 
                        nota = $4
                    WHERE id = $5;
                `;
                await pool.query(updateQuery, [puntos_obtenidos, total_puntos, asistencia, nota, existeReg.rows[0].id]);
            } else {
                // 3. INSERT explícito mapeado uno a uno
                const insertQuery = `
                    INSERT INTO calificaciones (matricula_id, materia_id, tipo_examen, puntos_obtenidos, total_puntos, asistencia, nota)
                    VALUES ($1, $2, $3, $4, $5, $6, $7);
                `;
                await pool.query(insertQuery, [
                    matricula_id, 
                    materia_id, 
                    tipo_examen, 
                    puntos_obtenidos, 
                    total_puntos, 
                    asistencia, 
                    nota
                ]);
            }
        }

        return res.json({ success: true, mensaje: "Calificaciones guardadas exitosamente" });

    } catch (error) {
        console.error('❌ Error crítico en el proceso de guardado:', error.message);
        return res.status(500).json({ error: 'Error interno del servidor al guardar.' });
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

app.get('/api/alumno/mis_materias/:usuario_id', async (req, res) => {
    const usuarioId = req.params.usuario_id;

    try {
        const consultaMatricula = `
            SELECT carrera_id, semestre, estado 
            FROM matriculas 
            WHERE usuario_id = CAST($1 AS INTEGER);
        `;
        const resMatricula = await pool.query(consultaMatricula, [parseInt(usuarioId, 10)]);

        if (resMatricula.rowCount === 0 || resMatricula.rows[0].estado !== 'ACTIVO') {
            return res.status(200).json({ status: 'sin_matricula', materias: [] });
        }

        const { carrera_id, semestre } = resMatricula.rows[0];

        // 💡 Usamos el nuevo nombre breve: materia_vinculada
        const consultaMaterias = `
            SELECT m.id, m.nombre, m.semestre, u.nombre AS docente_nombre,
                   EXISTS (
                       SELECT 1 FROM materia_vinculada mv 
                       WHERE mv.materia_id = m.id AND mv.usuario_id = CAST($1 AS INTEGER)
                   ) AS ya_inscrito
            FROM materias m
            LEFT JOIN usuarios u ON m.docente_id = u.id
            WHERE m.carrera_id = CAST($2 AS INTEGER) 
              AND m.semestre = CAST($3 AS INTEGER)
            ORDER BY m.nombre ASC;
        `;
        
        const resMaterias = await pool.query(consultaMaterias, [parseInt(usuarioId, 10), carrera_id, semestre]);

        return res.status(200).json({
            status: 'ok',
            materias: resMaterias.rows
        });

    } catch (error) {
        console.error('❌ Error al cargar materias del alumno:', error.message);
        return res.status(500).json({ error: 'Error interno del servidor.' });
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

app.delete('/api/admin/eliminar_estudiante/:id', async (req, res) => {
    const usuarioId = req.params.id;

    if (!usuarioId || usuarioId === 'undefined' || usuarioId === 'null') {
        return res.status(400).json({ success: false, mensaje: 'ID de estudiante no válido.' });
    }
    try {
        console.log(`🗑️ [BD] Iniciando borrado en cadena para el usuario_id: ${usuarioId}`);

        // 1. Primero borramos la matrícula (por integridad de llaves foráneas si aplica)
        await pool.query(`
            DELETE FROM matriculas 
            WHERE usuario_id = CAST($1 AS INTEGER) OR id = CAST($1 AS INTEGER)
        `, [parseInt(usuarioId, 10)]);

        const resultadoEstudiantes = await pool.query(`
            DELETE FROM estudiantes 
            WHERE usuario_id = CAST($1 AS INTEGER)
        `, [parseInt(usuarioId, 10)]);

        console.log(`📊 [BD] Limpieza exitosa en tablas académicas.`);

        return res.status(200).json({ 
            success: true, 
            mensaje: 'El estudiante y sus registros académicos fueron eliminados correctamente.' 
        });

    } catch (error) {
        console.error('❌ Error crítico en el borrado en cadena:', error.message);
        return res.status(500).json({ 
            success: false, 
            mensaje: 'Error interno al procesar la eliminación completa: ' + error.message 
        });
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

// REGISTRAR ESTUDIANTE Y MATRÍCULA 
app.post('/api/admin/registrar_matricula', async (req, res) => {
    const { usuario_id, carrera_id, semestre } = req.body;

    if (!usuario_id || !carrera_id) {
        return res.status(400).json({ error: 'Faltan parámetros obligatorios (usuario_id o carrera_id).' });
    }

    try {
        // 1. Validamos que no tenga ya asignado ese semestre en esa carrera
        const verificarQuery = `
            SELECT id FROM matriculas 
            WHERE usuario_id = CAST($1 AS INTEGER) 
              AND carrera_id = CAST($2 AS INTEGER) 
              AND semestre = $3
        `;
        const existe = await pool.query(verificarQuery, [usuario_id, carrera_id, semestre || '1']);

        if (existe.rows.length > 0) {
            return res.status(400).json({ error: 'Este estudiante ya se encuentra matriculado en esta carrera y semestre.' });
        }

        // 2. Insertamos la matrícula de forma limpia asignándole el estado 'activo' propio de la matrícula
        const insertarQuery = `
            INSERT INTO matriculas (usuario_id, carrera_id, semestre, estado)
            VALUES (CAST($1 AS INTEGER), CAST($2 AS INTEGER), $3, 'activo');
        `;
        await pool.query(insertarQuery, [usuario_id, carrera_id, semestre || '1']);
        
        return res.sendStatus(201); // Éxito, responde al frontend para cerrar el modal

    } catch (error) {
        console.error('❌ Error al registrar matrícula:', error.message);
        return res.status(500).json({ error: 'Error interno del servidor al guardar la matrícula.' });
    }
});

/* ACTUALIZAR O RE-MATRICULAR */
app.put('/api/admin/actualizar_matricula', async (req, res) => {
    const { usuario_id, carrera_id, semestre, estado } = req.body;

    if (!usuario_id) {
        return res.status(400).json({ error: 'El ID del usuario es requerido.' });
    }

    try {
        console.log(`📝 [BD] Sincronizando historial para usuario_id: ${usuario_id}`);

        // 1. SOLUCIÓN LLAVE FORÁNEA: Asegurar que exista en la tabla estudiantes primero
        const verificarEstudiante = await pool.query(
            'SELECT COUNT(*) FROM estudiantes WHERE usuario_id = CAST($1 AS INTEGER)', 
            [parseInt(usuario_id, 10)]
        );

        if (parseInt(verificarEstudiante.rows[0].count, 10) === 0) {
            console.log(`➕ [BD] Insertando registro base en estudiantes para ID: ${usuario_id}`);
            await pool.query(
                'INSERT INTO estudiantes (usuario_id) VALUES (CAST($1 AS INTEGER))', 
                [parseInt(usuario_id, 10)]
            );
        }

        // 2. VERIFICAR MATRÍCULA: Comprobamos si ya tiene una fila en matriculas
        const verificarMatricula = await pool.query(
            'SELECT COUNT(*) FROM matriculas WHERE usuario_id = CAST($1 AS INTEGER)',
            [parseInt(usuario_id, 10)]
        );

        const tieneMatricula = parseInt(verificarMatricula.rows[0].count, 10) > 0;

        if (tieneMatricula) {
            // 🔄 SI YA EXISTE: Hacemos un UPDATE tradicional y limpio
            console.log(`🔄 [BD] Actualizando matrícula existente para el usuario_id: ${usuario_id}`);
            const queryUpdate = `
                UPDATE matriculas 
                SET carrera_id = CAST($2 AS INTEGER),
                    semestre = CAST($3 AS INTEGER),
                    estado = $4,
                    fecha_matricula = NOW()
                WHERE usuario_id = CAST($1 AS INTEGER);
            `;
            await pool.query(queryUpdate, [
                parseInt(usuario_id, 10),
                carrera_id ? parseInt(carrera_id, 10) : null,
                semestre ? parseInt(semestre, 10) : null,
                estado || 'INACTIVO'
            ]);

        } else {
            // ➕ SI NO EXISTE: Hacemos un INSERT directo de la nueva fila
            console.log(`➕ [BD] Insertando nueva matrícula para el usuario_id: ${usuario_id}`);
            const queryInsert = `
                INSERT INTO matriculas (usuario_id, carrera_id, semestre, estado, fecha_matricula)
                VALUES (CAST($1 AS INTEGER), CAST($2 AS INTEGER), CAST($3 AS INTEGER), $4, NOW());
            `;
            await pool.query(queryInsert, [
                parseInt(usuario_id, 10),
                carrera_id ? parseInt(carrera_id, 10) : null,
                semestre ? parseInt(semestre, 10) : null,
                estado || 'INACTIVO'
            ]);
        }

        console.log(`✅ [BD] Proceso finalizado con éxito para el usuario ${usuario_id}`);
        return res.status(200).json({ 
            success: true, 
            mensaje: 'Situación académica guardada y actualizada con éxito en la base de datos.' 
        });

    } catch (error) {
        console.error('❌ Error crítico al actualizar situación académica:', error.message);
        return res.status(500).json({ 
            error: 'Error interno del servidor al procesar la actualización del estudiante: ' + error.message 
        });
    }
});

app.delete('/api/admin/eliminar_estudiante/:id', async (req, res) => {
    const usuarioId = req.params.id;

    if (!usuarioId || usuarioId === 'undefined' || usuarioId === 'null') {
        return res.status(400).json({ success: false, mensaje: 'ID de estudiante no válido.' });
    }

    try {
        console.log(`🗑️ [BD] Iniciando borrado total (Opción B) para el usuario_id: ${usuarioId}`);

        // 1. Limpiamos las entregas de tareas
        await pool.query('DELETE FROM entregas WHERE usuario_id = CAST($1 AS INTEGER)', [parseInt(usuarioId, 10)]);

        // 2. Limpiamos asistencias
        await pool.query('DELETE FROM asistencias WHERE usuario_id = CAST($1 AS INTEGER)', [parseInt(usuarioId, 10)]);

        // 3. Limpiamos la tabla de matriculas
        await pool.query('DELETE FROM matriculas WHERE usuario_id = CAST($1 AS INTEGER)', [parseInt(usuarioId, 10)]);

        // 4. Limpiamos la tabla de estudiantes
        await pool.query('DELETE FROM estudiantes WHERE usuario_id = CAST($1 AS INTEGER)', [parseInt(usuarioId, 10)]);

        // 5. ELIMINACIÓN DE RAÍZ: Borramos la cuenta para que NO pueda loguearse más
        const resultadoRaiz = await pool.query('DELETE FROM usuarios WHERE id = CAST($1 AS INTEGER)', [parseInt(usuarioId, 10)]);

        if (resultadoRaiz.rowCount === 0) {
            return res.status(404).json({ success: false, mensaje: 'El usuario ya no existía en la tabla raíz.' });
        }

        console.log(`📊 [BD] Usuario ${usuarioId} expulsado completamente del sistema.`);
        return res.status(200).json({ 
            success: true, 
            mensaje: 'Estudiante y cuenta de acceso eliminados por completo del sistema.' 
        });

    } catch (error) {
        console.error('❌ Error crítico en el borrado total:', error.message);
        return res.status(500).json({ success: false, mensaje: 'Error al eliminar: ' + error.message });
    }
});
/* ==========================================================================
   📌 LIMPIEZA AUTOMÁTICA: BORRAR ALUMNOS INACTIVOS POR MUCHO TIEMPO
   ========================================================================== */
app.delete('/api/admin/limpiar_inactivos_antiguos', async (req, res) => {
    try {
        console.log(`🧹 [BD] Ejecutando purga de usuarios inactivos por tiempo prolongado...`);

        // Buscamos los IDs de usuarios cuya matrícula esté INACTIVA y haya sido creada hace más de 6 meses
        // (Podés cambiar '6 months' por '1 year' o el tiempo que consideres)
        const buscarInactivosQuery = `
            SELECT usuario_id FROM matriculas 
            WHERE estado = 'INACTIVO' 
            AND fecha_matricula < NOW() - INTERVAL '6 months';
        `;
        const { rows: inactivos } = await pool.query(buscarInactivosQuery);

        if (inactivos.length === 0) {
            return res.status(200).json({ success: true, mensaje: 'No se encontraron alumnos inactivos antiguos para depurar.' });
        }

        // Borramos en cascada para cada usuario inactivo encontrado
        for (let alumno of inactivos) {
            const uid = alumno.usuario_id;
            await pool.query('DELETE FROM entregas WHERE usuario_id = $1', [uid]);
            await pool.query('DELETE FROM asistencias WHERE usuario_id = $1', [uid]);
            await pool.query('DELETE FROM matriculas WHERE usuario_id = $1', [uid]);
            await pool.query('DELETE FROM estudiantes WHERE usuario_id = $1', [uid]);
            await pool.query('DELETE FROM usuarios WHERE id = $1', [uid]);
        }

        console.log(`✅ [BD] Se eliminaron permanentemente ${inactivos.length} cuentas inactivas.`);
        return res.status(200).json({ 
            success: true, 
            mensaje: `Se eliminaron con éxito ${inactivos.length} estudiantes inactivos de larga duración.` 
        });

    } catch (error) {
        console.error('❌ Error en la depuración automática:', error.message);
        return res.status(500).json({ success: false, mensaje: 'Error interno en la depuración.' });
    }
});

// OBTENER ALUMNOS COMPLETO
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

/* ENTREGA DE TAREAS */

// 1. CONSULTAR ESTADO DE LA ENTREGA (Saber si el alumno ya alzó su tarea)
app.get('/api/alumno/estado_entrega', async (req, res) => {
    const { usuario_id, tarea_id } = req.query;

    if (!usuario_id || !tarea_id) {
        return res.status(400).json({ error: 'Faltan parámetros requeridos (usuario_id, tarea_id).' });
    }

    try {
        const queryText = `
            SELECT id, nombre_archivo, ruta_archivo, fecha_entrega 
            FROM entregas_tareas 
            WHERE usuario_id = CAST($1 AS INTEGER) AND tarea_id = CAST($2 AS INTEGER);
        `;
        const result = await pool.query(queryText, [parseInt(usuario_id, 10), parseInt(tarea_id, 10)]);

        if (result.rowCount > 0) {
            return res.status(200).json({ entregado: true, datos: result.rows[0] });
        } else {
            return res.status(200).json({ entregado: false });
        }
    } catch (error) {
        console.error('❌ Error al consultar estado de entrega:', error.message);
        return res.status(500).json({ error: 'Error interno del servidor al verificar la tarea.' });
    }
});

// 2. REGISTRAR O ACTUALIZAR ENTREGA (Alzar archivo)
app.post('/api/alumno/subir_entrega', uploadTarea.single('archivo_tarea'), async (req, res) => {
    const { usuario_id, tarea_id } = req.body;

    if (!req.file) {
        return res.status(400).json({ success: false, error: 'No se ha adjuntado ningún archivo.' });
    }

    try {
        const nombreOriginal = req.file.originalname;
        // La ruta web que usará el frontend para abrir el archivo
        const rutaWeb = `/uploads/entregas/${req.file.filename}`;

        // Usamos ON CONFLICT por si el alumno vuelve a subir para que reemplace el registro viejo
        const queryText = `
            INSERT INTO entregas_tareas (usuario_id, tarea_id, nombre_archivo, ruta_archivo)
            VALUES (CAST($1 AS INTEGER), CAST($2 AS INTEGER), $3, $4)
            ON CONFLICT (usuario_id, tarea_id) 
            DO UPDATE SET nombre_archivo = $3, ruta_archivo = $4, fecha_entrega = CURRENT_TIMESTAMP;
        `;

        await pool.query(queryText, [parseInt(usuario_id, 10), parseInt(tarea_id, 10), nombreOriginal, rutaWeb]);

        return res.status(200).json({
            success: true,
            message: '🎉 ¡Tu tarea ha sido alzada con éxito!'
        });

    } catch (error) {
        console.error('❌ Error al guardar la entrega en la base de datos:', error.message);
        return res.status(500).json({ success: false, error: 'Error interno al procesar el archivo.' });
    }
});

// 3. ANULAR / ELIMINAR ENTREGA (Permite al alumno borrar su entrega errónea para subir otra)
app.delete('/api/alumno/eliminar_entrega/:id', async (req, res) => {
    const entregaId = req.params.id;

    try {
        // Primero buscamos la ruta del archivo por si queres borrarlo físicamente del disco
        const buscarQuery = 'SELECT ruta_archivo FROM entregas_tareas WHERE id = CAST($1 AS INTEGER);';
        const resBuscar = await pool.query(buscarQuery, [parseInt(entregaId, 10)]);

        if (resBuscar.rowCount > 0) {
            const rutaRelativa = resBuscar.rows[0].ruta_archivo;
            const rutaFisicaAbsoluta = path.join(__dirname, rutaRelativa);
            
            // Borramos el archivo físico del disco de forma segura para no llenar espacio con basura
            if (fs.existsSync(rutaFisicaAbsoluta)) {
                fs.unlinkSync(rutaFisicaAbsoluta);
            }
        }

        // Borramos el registro de la base de datos
        const deleteQuery = 'DELETE FROM entregas_tareas WHERE id = CAST($1 AS INTEGER);';
        await pool.query(deleteQuery, [parseInt(entregaId, 10)]);

        return res.status(200).json({ success: true, message: 'Entrega anulada correctamente. Ya puedes subir un nuevo archivo.' });

    } catch (error) {
        console.error('❌ Error al anular la entrega:', error.message);
        return res.status(500).json({ success: false, error: 'No se pudo eliminar la entrega del servidor.' });
    }
});

// INICIALIZACIÓN DEL SERVIDOR

app.listen(PORT, () => {
    console.log(`🚀 Servidor corriendo de forma íntegra en http://localhost:${PORT}`);
});