import AuthForm from "../components/AuthForm";
import { useAuth } from "../context/AuthContext";

export default function Signup() {
  const { signup } = useAuth();
  return <AuthForm mode="signup" onSubmit={signup} />;
}
