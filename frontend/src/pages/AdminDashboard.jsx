import { useState, useEffect } from 'react';
import Header from '../components/layout/Header';
import SectionCard from '../components/layout/SectionCard';
import TaskStats from '../components/tasks/TaskStats';
import { userService, taskService } from '../services/taskService';
import Loading from '../components/common/Loading';

const AdminDashboard = ({ user, onLogout }) => {
  const [materias, setMaterias] = useState([]);
  const [selectedMateria, setSelectedMateria] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user?.role === 'docente') {
      fetchDocenteMaterias();
    } else if (user?.role === 'estudiante') {
      fetchEstudianteMaterias();
    }
  }, [user]);

  useEffect(() => {
    if (selectedMateria) {
      fetchTasks();
    }
  }, [selectedMateria]);

  const fetchDocenteMaterias = async () => {
    setLoading(true);
    try {
      const response = await userService.getDocenteMaterias(user.id);
      setMaterias(response.data);
    } catch (err) {
      console.error('Error al cargar materias:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchEstudianteMaterias = async () => {
    setLoading(true);
    try {
      const response = await userService.getMaterias();
      setMaterias(response.data);
    } catch (err) {
      console.error('Error al cargar materias:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchTasks = async () => {
    try {
      const response = await taskService.getPanel(selectedMateria.id);
      setTasks(response.data);
    } catch (err) {
      console.error('Error al cargar tareas:', err);
    }
  };

  if (loading) return <Loading />;

  return (
    <div className="min-h-screen bg-gray-100">
      <Header user={user} onLogout={onLogout} />
      <div className="max-w-7xl mx-auto px-4 py-8">
        <h1 className="text-3xl font-bold mb-6">Dashboard</h1>

        <div className="grid grid-cols-3 gap-4">
          <SectionCard title="Materias" className="col-span-1">
            <select
              onChange={(e) => {
                const materia = materias.find((m) => m.id.toString() === e.target.value);
                setSelectedMateria(materia);
              }}
              className="w-full px-3 py-2 border rounded"
            >
              <option value="">Seleccionar materia...</option>
              {materias.map((materia) => (
                <option key={materia.id} value={materia.id}>
                  {materia.materia_nombre || materia.nombre}
                </option>
              ))}
            </select>
          </SectionCard>

          <div className="col-span-2">
            {selectedMateria && (
              <>
                <TaskStats stats={{ total: tasks.length, entregadas: 0, calificadas: 0 }} />
                <SectionCard title="Tareas y Evaluaciones">
                  {tasks.length > 0 ? (
                    <div className="space-y-2">
                      {tasks.map((task) => (
                        <div key={task.id} className="p-3 bg-gray-50 rounded">
                          <p className="font-medium">{task.titulo}</p>
                          <p className="text-sm text-gray-600">{task.fecha} - {task.hora}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-gray-500">No hay tareas disponibles</p>
                  )}
                </SectionCard>
              </>
            )}
          </div>
        </div>

        <button
          onClick={onLogout}
          className="mt-8 bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700"
        >
          Cerrar Sesión
        </button>
      </div>
    </div>
  );
};

export default AdminDashboard;
