import { useState } from 'react';
import { authService } from '../services/taskService';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import ErrorMessage from '../components/common/ErrorMessage';

const LoginPage = ({ onBack, onLogin }) => {
  const [formData, setFormData] = useState({ cedula: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const response = await authService.login(formData.cedula, formData.password);
      const userData = response.data;
      if (userData.success) {
        onLogin(userData);
      } else {
        setError(userData.mensaje || 'Error al iniciar sesión');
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
        <h2 className="text-2xl font-bold mb-6 text-center">Iniciar Sesión</h2>
        {error && <ErrorMessage message={error} onClose={() => setError('')} />}
        <form onSubmit={handleSubmit}>
          <Input
            label="Cédula"
            type="text"
            name="cedula"
            value={formData.cedula}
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
          <Button type="submit" disabled={loading} className="w-full">
            {loading ? 'Iniciando sesión...' : 'Iniciar Sesión'}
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

export default LoginPage;
