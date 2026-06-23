import express from 'express';
import cors from 'cors';
import errorHandler from './middleware/errorHandler.js';
import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import taskRoutes from './routes/taskRoutes.js';
import matriculaRoutes from './routes/matriculaRoutes.js';
import pool from './config/db.js';

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/matriculas', matriculaRoutes);

app.get('/api/health', async (req, res) => {
    try {
        await pool.query('SELECT 1');
        res.status(200).json({ status: 'OK', database: 'connected' });
    } catch {
        res.status(503).json({ status: 'DEGRADED', database: 'disconnected' });
    }
});

// Legacy routes for backwards compatibility
app.post('/api/login', (req, res) => {
    res.redirect(307, '/api/auth/login');
});

app.post('/api/registrar', (req, res) => {
    res.redirect(307, '/api/auth/register');
});

app.get('/api/lista_materias', (req, res) => {
    res.redirect('/api/users/materias');
});

app.get('/api/carreras', (req, res) => {
    res.redirect('/api/users/carreras');
});

app.use((req, res) => {
    res.status(404).json({ success: false, mensaje: 'Ruta no encontrada.' });
});

app.use(errorHandler);

export default app;
