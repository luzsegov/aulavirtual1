export const Button = ({ children, variant = 'primary', className = '', ...props }) => {
  const variantStyles = {
    primary: 'bg-blue-600 text-white hover:bg-blue-700',
    secondary: 'bg-gray-300 text-black hover:bg-gray-400',
    danger: 'bg-red-600 text-white hover:bg-red-700',
    light: 'bg-white text-blue-700 hover:bg-blue-50',
    outline: 'border-2 border-white bg-transparent text-white hover:bg-blue-700',
  };

  return (
    <button
      className={`px-4 py-2 rounded font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${variantStyles[variant] || variantStyles.primary} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
};

export default Button;
