import axiosClient from '../api/axiosClient';

export const authService = {
  login: async (cedula, password) => {
    return axiosClient.post('/auth/login', { cedula, password });
  },

  register: async (userData) => {
    return axiosClient.post('/auth/register', userData);
  },
};

export const userService = {
  getCarreras: async () => {
    return axiosClient.get('/users/carreras');
  },

  getMaterias: async () => {
    return axiosClient.get('/users/materias');
  },

  getCalificaciones: async (alumnoId) => {
    return axiosClient.get('/users/calificaciones', { params: { alumno_id: alumnoId } });
  },

  getDocenteMaterias: async (usuarioId) => {
    return axiosClient.get('/users/docente/materias', { params: { usuario_id: usuarioId } });
  },

  getDocenteCarreras: async (usuarioId) => {
    return axiosClient.get('/users/docente/carreras', { params: { usuario_id: usuarioId } });
  },
};

export const taskService = {
  getPanel: async (materiaId) => {
    return axiosClient.get('/tasks/panel', { params: { materia_id: materiaId } });
  },

  createTask: async (taskData) => {
    return axiosClient.post('/tasks/create', taskData);
  },

  updateVisibility: async (tareaId, visibilidad) => {
    return axiosClient.post('/tasks/visibility', { tarea_id: tareaId, visibilidad });
  },

  getAlumnosPorMateria: async (materiaId) => {
    return axiosClient.get('/tasks/alumnos', { params: { materia_id: materiaId } });
  },

  saveCalificaciones: async (calificaciones) => {
    return axiosClient.post('/tasks/calificaciones', { calificaciones });
  },
};

export const matriculaService = {
  validar: async (usuarioId, carreraId, claveIngresada) => {
    return axiosClient.post('/matriculas/validar', {
      usuario_id: usuarioId,
      carrera_id: carreraId,
      clave_ingresada: claveIngresada,
    });
  },

  confirmar: async (usuarioId, carreraId) => {
    return axiosClient.post('/matriculas/confirmar', {
      usuario_id: usuarioId,
      carrera_id: carreraId,
    });
  },

  obtenerMaterias: async (usuarioId, carreraId, semestre) => {
    return axiosClient.get('/matriculas/obtener-materias', {
      params: { usuario_id: usuarioId, carrera_id: carreraId, semestre },
    });
  },
};
