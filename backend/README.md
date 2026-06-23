# Backend API - Aula Virtual

Servidor backend para la plataforma Aula Virtual, construido con Express.js y PostgreSQL.

## Estructura del Proyecto

```
backend/
├── src/
│   ├── app.js                 # Configuración principal de Express
│   ├── server.js              # Punto de entrada del servidor
│   ├── config/
│   │   └── db.js              # Configuración de conexión a base de datos
│   ├── controllers/           # Lógica de negocio
│   │   ├── authController.js
│   │   ├── userController.js
│   │   ├── taskController.js
│   │   └── matriculaController.js
│   ├── middleware/            # Middlewares personalizados
│   │   └── errorHandler.js
│   └── routes/                # Definición de rutas
│       ├── authRoutes.js
│       ├── userRoutes.js
│       ├── taskRoutes.js
│       └── matriculaRoutes.js
├── package.json
└── README.md
```

## Instalación

1. Navegar a la carpeta backend:
```bash
cd backend
```

2. Instalar dependencias:
```bash
npm install
```

## Variables de Entorno

Copiar `.env.example` como `.env` en la raíz del backend y completar los valores locales:

```
DB_USER=postgres
DB_HOST=localhost
DB_NAME=aula_virtual
DB_PASSWORD=change_me
DB_PORT=5432
NODE_ENV=development
PORT=3001
```

## Ejecutar el Servidor

### Modo Desarrollo:
```bash
npm run dev
```

### Modo Producción:
```bash
npm start
```

El servidor estará disponible en `http://localhost:3001`. El puerto 3000 queda reservado para la aplicación clásica de la raíz.

## Rutas Disponibles

### Autenticación
- `POST /api/auth/login` - Iniciar sesión
- `POST /api/auth/register` - Registrar nuevo usuario

### Usuarios
- `GET /api/users/carreras` - Obtener carreras
- `GET /api/users/materias` - Obtener materias
- `GET /api/users/calificaciones` - Obtener calificaciones
- `GET /api/users/docente/materias` - Materias del docente
- `GET /api/users/docente/carreras` - Carreras del docente

### Tareas
- `GET /api/tasks/panel` - Panel de tareas
- `POST /api/tasks/create` - Crear tarea
- `POST /api/tasks/visibility` - Actualizar visibilidad
- `GET /api/tasks/alumnos` - Alumnos por materia
- `POST /api/tasks/calificaciones` - Guardar calificaciones

### Matrículas
- `POST /api/matriculas/validar` - Validar matrícula
- `POST /api/matriculas/confirmar` - Confirmar matrícula
- `GET /api/matriculas/obtener-materias` - Materias por carrera

## Base de Datos

Este proyecto requiere PostgreSQL. Ver `../aula_virtual.sql` para el esquema de la base de datos.
