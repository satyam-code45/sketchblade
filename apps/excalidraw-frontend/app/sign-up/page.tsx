import SignUpForm from "@/components/SignUpForm";
import { SignedInRedirect } from "@/components/SignedInRedirect";

export default function SignUp() {
  return (
    <>
      <SignedInRedirect path="/sign-up" />
      <SignUpForm />
    </>
  );
}
