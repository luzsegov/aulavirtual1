# 🎓 Aula Virtual - IFD Santa Clara

## 👥 AUTORES
* **Luz Maria Segovia Cáceres**
* **Araceli Isabel Vazquez López**

---
## DESCRIPCIÓN
Este proyecto es un **Sistema de Administración de Cursos Virtuales (LMS) y Gestión Académica** desarrollado para el Instituto de Formación Docente Santa Clara en Coronel Oviedo. La plataforma permite un control total sobre la comunidad educativa, desde la administración de usuarios hasta el seguimiento pedagógico.

---


## 🏛️ GESTIÓN ADMINISTRATIVA
El sistema cuenta con un módulo de **Super-Administrador** diseñado para centralizar el control de la institución:

* **Control de Usuarios:** Capacidad para crear, editar y gestionar perfiles específicos para **Docentes** y **Alumnos**.
* **Gestión de Matrículas:** Supervisión de las cantidades de alumnos matriculados y docentes activos en la institución.
* **Seguridad Centralizada:** El administrador es el único encargado de dar el alta a nuevos miembros, garantizando la integridad de la base de datos.

---

## 🚀 TECNOLOGÍAS UTILIZADAS

* **Frontend principal (diseño clásico):** HTML, CSS y JavaScript puro dentro de `legacy/`.
* **Frontend moderno:** React + Vite dentro de `frontend/`.
* **Backend principal:** Node.js + Express en `server.js` con endpoints API para la UI clásica.
* **Backend separado:** Express + PostgreSQL en `backend/` para la arquitectura moderna.
* **Base de Datos:** [PostgreSQL](https://www.postgresql.org/).

---

## ▶️ EJECUTAR EL DISEÑO CLÁSICO

1. En la raíz del proyecto, instala dependencias si aún no lo hiciste:
   ```bash
   npm install
   ```
2. Inicia el servidor monolítico que sirve el diseño antiguo y las APIs:
   ```bash
   npm run dev
   ```
3. Abre en el navegador:
   ```text
   http://localhost:3000
   ```

> El archivo principal que se sirve es `legacy/Index.html`, y el backend clásico está en `server.js`.

---

## 📂 ESTRUCTURA DEL PROYECTO

```text
aulavirtual/
├── backend/             # API modular para el frontend React
├── frontend/            # Aplicación React + Vite
├── legacy/              # Interfaz clásica y archivos subidos
├── scripts/             # Utilidades de mantenimiento de base de datos
├── aula_virtual.sql     # Esquema y datos de PostgreSQL
├── server.js            # Servidor principal de la interfaz clásica
└── legacy-server.js     # Servidor estático sin API
```

## CONFIGURACIÓN

Copia `.env.example` como `.env` y reemplaza `DB_PASSWORD` con la contraseña local de PostgreSQL. Los subproyectos incluyen sus propios archivos `.env.example`.
