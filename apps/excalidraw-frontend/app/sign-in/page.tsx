import SignInForm from "@/components/SignInForm";
import { SignedInRedirect } from "@/components/SignedInRedirect";

export default function SignIn() {
  return (
    <>
      <SignedInRedirect path="/sign-in" />
      <SignInForm />
    </>
  );
}
