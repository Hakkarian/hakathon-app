import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { SupabaseAuth } from '../components/auth/SupabaseAuth';
import { useSupabaseAuthStore } from '../store/supabaseAuthStore';

export const RegisterPage = () => {
  const navigate = useNavigate();
  const { isAuthenticated, isLoading } = useSupabaseAuthStore();

  // Redirect if already authenticated
  useEffect(() => {
    if (isAuthenticated && !isLoading) {
      navigate('/chat', { replace: true });
    }
  }, [isAuthenticated, isLoading, navigate]);

  const handleSuccess = () => {
    navigate('/chat', { replace: true });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md">
        <SupabaseAuth onSuccess={handleSuccess} />
      </div>
    </div>
  );
};

export default RegisterPage;
