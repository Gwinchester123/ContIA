import Logo from "./Logo";
import ThemeToggle from "./ThemeToggle";

export default function AuthBrand() {
  return (
    <div className="auth-brand-row">
      <div className="brand auth-brand">
        <Logo />
      </div>
      <ThemeToggle />
    </div>
  );
}
