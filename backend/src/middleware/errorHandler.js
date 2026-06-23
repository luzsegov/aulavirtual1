/**
 * Middleware para manejo centralizado de errores
 */
export const errorHandler = (err, req, res, _next) => {
    console.error('❌ Error:', err.message);

    const status = err.status || 500;
    const message = status >= 500 && process.env.NODE_ENV !== 'development'
        ? 'Error interno del servidor'
        : err.message || 'Error interno del servidor';

    res.status(status).json({
        success: false,
        mensaje: message,
        error: process.env.NODE_ENV === 'development' ? err : undefined
    });
};

export default errorHandler;
