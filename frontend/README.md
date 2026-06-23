# Frontend - Aula Virtual

Frontend de React + Vite para la plataforma Aula Virtual.

## Estructura del Proyecto

```
frontend/
├── src/
│   ├── App.jsx                # Componente principal
│   ├── main.jsx               # Punto de entrada
│   ├── index.css              # Estilos globales
│   ├── api/
│   │   └── axiosClient.js     # Cliente HTTP
│   ├── components/
│   │   ├── common/            # Componentes comunes
│   │   ├── layout/            # Componentes de diseño
│   │   ├── tasks/             # Resumen de tareas
│   │   └── ui/                # Componentes UI reutilizables
│   ├── pages/                 # Páginas
│   └── services/              # Servicios de API
├── index.html
├── package.json
├── vite.config.js
├── tailwind.config.js
├── postcss.config.js
└── eslint.config.js
```

## Instalación

1. Navegar a la carpeta frontend:
```bash
cd frontend
```

2. Instalar dependencias:
```bash
npm install
```

## Desarrollo

### Modo Desarrollo:
```bash
npm run dev
```

La aplicación estará disponible en `http://localhost:5173`

### Build:
```bash
npm run build
```

### Preview:
```bash
npm run preview
```

### Lint:
```bash
npm run lint
```

## Variables de Entorno

Copiar `.env.example` como `.env` en la raíz del frontend:

```
VITE_API_URL=http://localhost:3001/api
```

## Tecnologías

- **React 18**: Librería UI
- **Vite**: Build tool y dev server
- **Tailwind CSS**: Utilidades CSS
- **Axios**: Cliente HTTP
- **ESLint**: Linter

## Componentes Principales

### Páginas
- `HomePage` - Página de inicio
- `LoginPage` - Página de login
- `RegisterPage` - Página de registro
- `AdminDashboard` - Dashboard principal

### Componentes
- Componentes UI base (`Button`, `Input`)
- Componentes de layout (Header, SectionCard)
- Resumen de tareas (`TaskStats`)
- Componentes comunes (`Loading`, `ErrorMessage`)
