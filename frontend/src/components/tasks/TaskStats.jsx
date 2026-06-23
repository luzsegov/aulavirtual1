export const TaskStats = ({ stats = {} }) => {
  return (
    <div className="grid grid-cols-3 gap-4 mb-6">
      <div className="bg-blue-100 rounded-lg p-4">
        <p className="text-gray-600 text-sm">Total Tareas</p>
        <p className="text-2xl font-bold text-blue-600">{stats.total || 0}</p>
      </div>
      <div className="bg-green-100 rounded-lg p-4">
        <p className="text-gray-600 text-sm">Entregadas</p>
        <p className="text-2xl font-bold text-green-600">{stats.entregadas || 0}</p>
      </div>
      <div className="bg-orange-100 rounded-lg p-4">
        <p className="text-gray-600 text-sm">Calificadas</p>
        <p className="text-2xl font-bold text-orange-600">{stats.calificadas || 0}</p>
      </div>
    </div>
  );
};

export default TaskStats;
