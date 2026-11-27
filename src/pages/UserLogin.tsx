import AuthLoginForm from "@/components/AuthLoginForm";

type Props = {
  onLoginSuccess: (empCode: string, displayName: string) => void;
};

export default function UserLogin({ onLoginSuccess }: Props) {
  return <AuthLoginForm onLoginSuccess={onLoginSuccess} />;
}
