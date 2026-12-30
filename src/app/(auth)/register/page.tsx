import RegisterForm from "@/components/forms/register-form";

export default function RegisterPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-600 rounded-2xl mb-4">
            <span className="text-white font-bold text-2xl">CF</span>
          </div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
            CtrlFin
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            Crie sua conta gratuita
          </p>
        </div>
        <RegisterForm />
      </div>
    </div>
  );
}
