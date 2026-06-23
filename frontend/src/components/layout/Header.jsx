export const Header = ({ user, onLogout }) => {
  return (
    <header className="bg-blue-600 text-white shadow">
      <div className="max-w-7xl mx-auto px-4 py-4 flex justify-between items-center">
        <h1 className="text-2xl font-bold">Aula Virtual</h1>
        <div className="flex items-center gap-4">
          {user && (
            <>
              <span>Hola, {user.nombre}</span>
              <button
                onClick={onLogout}
                className="bg-red-600 hover:bg-red-700 px-4 py-2 rounded"
              >
                Cerrar Sesión
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
};

export default Header;
