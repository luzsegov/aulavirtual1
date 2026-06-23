import { useEffect, useState } from 'react';
import { authService, userService } from '../services/taskService';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import ErrorMessage from '../components/common/ErrorMessage';

const RegisterPage = ({ onBack, onSuccess }) => {
  const [formData, setFormData] = useState({
    nombre: '',
    cedula: '',
    email: '',
    password: '',
    rol: 'estudiante',
    carrera_id: '',
  });
  const [carreras, setCarreras] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchCarreras = async () => {
      try {
        const response = await userService.getCarreras();
        setCarreras(response.data);
      } catch (err) {
        console.error('Error al cargar carreras:', err);
      }
    };
    fetchCarreras();
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const response = await authService.register(formData);
      if (response.data.success) {
        onSuccess();
      } else {
        setError(response.data.mensaje || 'Error al registrar');
      }
    } catch {
      setError('Error en la conexión. Intente de nuevo.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center px-4 py-8">
      <div className="bg-white rounded-lg shadow-lg p-6 sm:p-8 w-full max-w-md">
        <h2 className="text-2xl font-bold mb-6 text-center">Registrarse</h2>
        {error && <ErrorMessage message={error} onClose={() => setError('')} />}
        <form onSubmit={handleSubmit}>
          <Input
            label="Nombre"
            type="text"
            name="nombre"
            value={formData.nombre}
            onChange={handleChange}
            required
          />
          <Input
            label="Cédula"
            type="text"
            name="cedula"
            value={formData.cedula}
            onChange={handleChange}
            required
          />
          <Input
            label="Email"
            type="email"
            name="email"
            value={formData.email}
            onChange={handleChange}
            required
          />
          <Input
            label="Contraseña"
            type="password"
            name="password"
            value={formData.password}
            onChange={handleChange}
            required
          />
          <div className="mb-4">
            <label htmlFor="rol" className="block text-sm font-medium mb-2">Rol</label>
            <select
              id="rol"
              name="rol"
              value={formData.rol}
              onChange={handleChange}
              className="w-full px-3 py-2 border rounded"
            >
              <option value="estudiante">Estudiante</option>
              <option value="docente">Docente</option>
            </select>
          </div>
          {formData.rol === 'estudiante' && (
            <div className="mb-4">
              <label htmlFor="carrera_id" className="block text-sm font-medium mb-2">Carrera</label>
              <select
                id="carrera_id"
                name="carrera_id"
                value={formData.carrera_id}
                onChange={handleChange}
                className="w-full px-3 py-2 border rounded"
              >
                <option value="">Seleccionar carrera...</option>
                {carreras.map((carrera) => (
                  <option key={carrera.id} value={carrera.id}>
                    {carrera.nombre}
                  </option>
                ))}
              </select>
            </div>
          )}
          <Button type="submit" disabled={loading} className="w-full">
            {loading ? 'Registrando...' : 'Registrarse'}
          </Button>
        </form>
        <button
          onClick={onBack}
          className="w-full mt-4 text-blue-600 hover:underline"
        >
          Volver
        </button>
      </div>
    </div>
  );
};

export default RegisterPage;
