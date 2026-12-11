// Sends a signed-in visitor on to their rooms before the page paints.
//
// An inline script rather than an effect: the token lives in localStorage, so
// the server cannot see it, and an effect would flash the landing page first.
// It runs only on a full page load, so a signed-in user who deliberately
// navigates here from inside the app (the dashboard's Home link) stays put.
// `path` limits it to one URL, which is how /home can reuse the landing page
// without bouncing.
export function SignedInRedirect({ path, to = "/dashboard" }: { path: string; to?: string }) {
  const js = `try{if(location.pathname===${JSON.stringify(path)}&&localStorage.getItem("token"))location.replace(${JSON.stringify(to)})}catch(e){}`;
  return <script dangerouslySetInnerHTML={{ __html: js }} />;
}
