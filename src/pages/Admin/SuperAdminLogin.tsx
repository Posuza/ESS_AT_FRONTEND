import AuthLoginForm from "@/components/AuthLoginForm";

type Props = {
  onLoginSuccess: (empCode: string, displayName: string) => void;
};

export default function SuperAdminLogin({ onLoginSuccess }: Props) {
  return <AuthLoginForm adminRole="super_admin" onLoginSuccess={onLoginSuccess} />;
}
