import Button from '../components/ui/Button';

const HomePage = ({ onLogin, onNavigate }) => {
  return (
    <div className="min-h-screen bg-gradient-to-r from-blue-500 to-blue-600">
      <div className="max-w-7xl mx-auto px-4 py-16 text-center">
        <h1 className="text-5xl leading-tight font-bold text-white mb-6 py-1">Aula Virtual</h1>
        <p className="text-xl text-blue-100 mb-8">
          Plataforma educativa moderna para docentes y estudiantes
        </p>
        <div className="flex flex-wrap gap-4 justify-center">
          <Button
            variant="light"
            onClick={onLogin}
          >
            Iniciar Sesión
          </Button>
          <Button
            variant="outline"
            onClick={() => onNavigate('register')}
          >
            Registrarse
          </Button>
        </div>
      </div>
    </div>
  );
};

export default HomePage;
