import AuthLoginForm from "@/components/AuthLoginForm";

type Props = {
  onLoginSuccess: (empCode: string, displayName: string) => void;
};

export default function AdminLogin({ onLoginSuccess }: Props) {
  return <AuthLoginForm adminRole="admin" onLoginSuccess={onLoginSuccess} />;
}
